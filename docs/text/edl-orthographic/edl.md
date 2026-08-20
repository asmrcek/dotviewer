# EDL and orthographic camera

This document contains notes about EDL and orthographic camera. Its purpose was to record observations found during trying to solve the problem, which eventually helped a lot when coming up with a viable solution.

You can treat these notes as a documentation. I'm afraid that not all claims are entirely correct (even though I hope they are), so don't take everything written in this document as a gospel.

## Original solution and its problems

Our orthographic camera is synchronized with perspective camera, which allows for seamless switching between the two while keeping the same view. But this also means that orthographic camera may end up somewhere inside the pointcloud. 

To achieve orthographic effect known from CAD software, orthographic camera is commonly set up such that it has its near plane value set to negative of its far value, i.e. the frustum ranges from `[-far, far]` instead of the standard `[near, far]`. This ensure that no matter where the camera ends up (be it outside or inside the pointcloud), the orthograhpic projection will display what it should display.

Unfortunately, the original EDL algorithm work only for the usual camera setup where near is positive. It doesn't work for cameras which have negative near value – everything behind the **camera** ends up white (no EDL).

> ❗ Note the distinction: behind the **camera**, not behind the near plane.

The reason is that the EDL saves depth of a fragment using the following formula which involves linear depth (distance of a fragment from the camera, in world units):

```glsl
// (fragment shader, regular pass for rendering the pointcloud)

// `fragmentColor` = standard color of the fragment, i.e. color of the point 
// from the pointcloud (often set to white, since EDL is usually used on 
// pointclouds without colors)
void edlColorPass (inout vec4 fragmentColor)
{
  fragmentColor.a = log2(vLinearDepth);
}
```

> For completeness, to see how `vLinearDepth` is initialized and how to potentially compute on CPU and display it interactively, see [Computing vLinearDepth in GLSL](#computing-vlineardepth-in-glsl)

The formula blows up when `vLinearDepth <= 0`, i.e. for points behind the camera, since `log2` is not defined for negative values (and is infinity for `0`).

You can see example of this on the screenshots below.

![Original EDL – points behind camera – no EDL](points-behind-camera-no-edl-big.webp)

![Original EDL – points behind camera – no EDL](edl-linear-depth.webp)

It's not uncommon to end up in the situation like this. It happens when the camera gets inside the pointcloud. 

Here is the same screenshot as the last one, with camera position visualized (red lines pointing to the position of the camera). The camera is slightly inside the pointcloud (near the building corner).

![EDL – points behind camera – camera position visualization](edl-abs-linear-depth-different-k-0-cam-pos-vis.webp)

> 💡 The screenshot shows a pointcloud with EDL using a first attempt to solve the problem (see the next chapter).

If we would switch to the perspective camera, we would clearly see that we're inside. 

If we zoom out a little bit, the perspective view would look like this (you can see that the corner is right in front of us):

![Zoomed out a bit – perspective view](edl-zoomed-out-bit-persp.webp)

For the record, the orthographic view would look like this:

![Zoomed out a bit – orthographic view](edl-zoomed-out-bit-ortho.webp)

Since we're outside of the pointcloud, EDL is okay.

## Solution

The crucial part of the solution is to ensure that we never pass a value `<= 0` into the `log2` function.

For reference, this is another screenshot of how a pointcloud may look with points behind the camera (behind the camera, not behind the near plane) being "cut off" and ending up with no EDL:

![Original EDL – points behind camera – no EDL](edl-linear-depth.webp)

### Absolute linear depth

Just take the absolute value of the linear depth and call it a day.

```glsl
void edlColorPass (inout vec4 fragmentColor)
{
  fragmentColor.a = log2(abs(vLinearDepth));
}
```

![EDL with absolute linear depth – without K](edl-abs-linear-depth-different-k-0.webp)

This works since we have ensure `log2` never receives negative values. 

However, it produces a sharp transition with a tiny white strip and a huge black halo at near plane. This is because the `log2` can still receive a `0` if linear depth is also `0`. We can improve this by ensuring that `log2` never receives `0` by adding a small number – let's call it `K` – which we set e.g. to `1.0`:

> 💡 Why the strip is white will be explained later in [Signed absolute linear depth solution](#signed-absolute-linear-depth-solution), but in short, it's because EDL algorithm works by comparing differences of EDL depths between pixels and if they're `0`, then no EDL effect for that pixels (so they remain with their original color – in our example pointcloud, that's pure white).

```glsl
void edlColorPass (inout vec4 fragmentColor)
{
  float K = 1.0;

  fragmentColor.a = log2(abs(vLinearDepth) + K);
}
```

![EDL with absolute linear depth – K=1](edl-abs-linear-depth-different-k-1.webp)

Even though the white strip is thicker now, the black halo is reduced and overall it's looking better. We can try to increase up the `K`, e.g. to `8.0`:

```glsl
void edlColorPass (inout vec4 fragmentColor)
{
  float K = 8.0;

  fragmentColor.a = log2(abs(vLinearDepth) + K);
}
```

![EDL with absolute linear depth – K=8](edl-abs-linear-depth-different-k-8.webp)

Black halo is now (almost) gone which is good, but the thick white seam is still there (bad) and the whole image got brighter (nothing dramatic yet, but still bad).

Unfortunately, increasing `K` beyond `8` is not the way. See the screenshot below where `K = 64`:

![EDL with absolute linear depth – K=64](edl-abs-linear-depth-different-k-64.webp)

Why is that? We'll simplify things a bit, but we can say that the value of `K` modifies the "base" EDL effect ("whiteness"):
- `K < 1`: sharp transition, tiny black strip, huge halo
  - the closer the value is to `0`, the more equivalent is to not using `K` at all
  - small values ensure that `log2` won't receive negative input in case when linear depth is `0`, but the overall result of the `log2` will be negative (since e.g. `log2(0.1) ~= -10`) which is allowed, but causes the tiny black strip (and halo)
- `K = 1`: sharp transition, thick white strip, reduced halo, no perceivable whiteness increase 👍
  - since `log2(1) = 0`, black strip is "replaced" with a white one
- `K = 8`: sharp transition, thick white strip, no halo, slightly increased whiteness
  - since `log2(8) = 3`, halo is almost erased, but at the expense of increased whiteness because of the `3` – all points enter with `+3` to the EDL screen pass (where the final EDL shade is computed) and that's becoming noticeable
- `K = 64`: dramatically increased whiteness to the point that features are not discernible
  - since `log2(8) = 6`, all points enter with `+6` to the EDL screen pass (where the final EDL shade is computed) and that changes appearance a lot

Note that the halo is not a direct result of `K` – `K` just afects depth written for points with linear depth of (near to) `0`. The halo is a result of EDL algorithm itself working with such depth.

The main reason why the halo happens is because our formula has a local extreme (or whatever they call it in math) at linear depth of `0`. To get rid of the halo, we have to get rid of the local extreme. That can be achieved by transforming the linear depth using value of the near plane, which we'll look into in the next solution attempt ([Shifting linear depth by near plane value](#shifting-linear-depth-by-near-plane-value)).

I want to emphasize that even though this naive solution has the disadvantage of the strip and halo, it also has one big advantage – it is (almost) not dependent on the frustum size, i.e. on `near`/`far` values. This means it works the same for all scenes "automatically", which is not the case for the next solutions involving linear depth shifting.

Before we continue to the next solution, we'll look into a variation of the current solution which slightly improves the result and – more importantly – **it doesn't displace "geometry" of pixels coming from behind the camera, which is an issue we likely haven't noticed yet**.

#### Signed absolute linear depth solution

There is one interesting variation of the solution based on the absolute linear depth. It's based on multiplying the logarithm by either `-1` or `1` depending on whether the (non-absolute, i.e. signed) linear depth was negative or positive:

```glsl
void edlColorPass (inout vec4 fragmentColor)
{
  float K = 1.0;

  // ❗
  fragmentColor.a = sign(vLinearDepth) * log2(abs(vLinearDepth) + K);
}
```

> 💡 Our `sign` function usage is practically equivalent to the expression `vLinearDepth < 0.0 ? -1.0 : 1.0`. The only difference is that `sign` evalutes to `0` if the `vLinearDepth` is `0`, but that doesn't bother us – in that case, logarithm result becomes `log2(1.0) = 0`, and zero is zero no matter with what we multiply it.

By multiplying with "a sign", we ensure that points in front of the camera have positive EDL depth, and points behind the camera have negative EDL depth. This is different from the standard absolute linear depth solution where points both in front of and behind the camera would have positive EDL depth. What does it mean in practice?

In the standard solution, since points on "both sides" (front vs behind) have same EDL depth values (we take the absolute value after all), EDL algorithm resolves EDL response for points approaching `0` (our local extreme) as `0.0`. Consider point with a linear depth of `0.01` (front of the camera), and a point behind with a linear depth of `-0.01` (behind the camera). EDL depth for both points ends up as ~ `0.014` (`log2(abs(0.01) + 1.0) == log2(abs(-0.01) + 1.0)`). This is the reason why we get that white strip (at least I think).

> 💡 EDL algorithm resolves EDL response based on **differences** between EDL depths of points.

But when we multiply EDL depth by a "sign", since points approaching `0` have same values but with different signs (e.g. ~ `0.014` vs `-0.014`), they will have non-zero response, so no white strip.

> 💡 Since our texture where we store EDL depth is a float texture (and not RGBA), storing negative values is fine.

The solution using signed absolute linear depth looks like this:

![EDL with signed absolute linear depth – K=1](edl-signed-abs-linear-depth-different-k-1.webp)

I would argue that it's looking a bit better than the standard solution 👍. We still have the halo of course, but without the white strip (**visually** without any strip, actually), I feel it's less distracting.

As with the standard solution, we can increase the `K` – e.g. to `8.0`:

![EDL with signed absolute linear depth – K=8](edl-signed-abs-linear-depth-different-k-8.webp)

The halo is gone (good), but we have a semi-thick black strip (bad) and the "brightness" of the scene has increased (bad) – the same thing which happens in the standard solution. I would argue that this looks worse than the standard solution (with `K = 8.0`) because the strip being black may incorrectly visually indicate that there are "holes" in the pointcloud or something like that. 

However, as it turns out, **signed solution should be always preferred over the standard solution** (regardless of `K`). The reason is that standard solution renders points behind the camera poorly, as we'll see in the next chapter ([Displacement of pixel "geometry" in Absolute linear depth solution](#displacement-of-pixel-geometry-in-absolute-linear-depth-solution)).

> 💡 A little side-note: in later solutions based on shifting linear depth ([Shifting linear depth by near plane value](#shifting-linear-depth-by-near-plane-value)), we also add a small `BIAS` to the formula for writing EDL depth into alpha (see [Role of BIAS in EDL depth pass with shifted linear depth](#role-of-bias-in-edl-depth-pass-with-shifted-linear-depth)). 
> 
> We deliberately don't do that in this solution. First, since in this solution, we can produce both negative and positive values, I don't think it would even work as intended. And second, and that's more important – we want to be as close to the original solution as possible, because in the end, even though this solution has its shortcomings, it will become the new default EDL solution (as discussed in the [Conclusion](#conclusion)).

#### Displacement of pixel "geometry" in Absolute linear depth solution

There's one issue with the standard (Absolute linear depth) solution – "geometry" of pixels coming from behind the camera is displaced a bit, resulting in the final image looking slightly wrong. It's not very noticeable when looking at the image itself, but when you compare standard solution with the signed one (used value of `K` doesn't matter), it's very clear:

> 💡 For the following screenshots, we have used `K = 8`.

![EDL absolute linear depth vs signed absolute linear depth – displaced geometry of absolute linear depth](edl-signed-vs-abs-depth-displaced-geometry.webp)

Okay, it's not really that clear even when looking at images side by side. Here is the annotated version of the comparison where some displaced parts are circled in red (there are also another visual regressions, some of them circled in blue):

![EDL absolute linear depth vs signed absolute linear depth – displaced geometry of absolute linear depth (highlighted some differences)](edl-signed-vs-abs-depth-displaced-geometry--annotated.svg)

> 💡 In practice, the difference is best observed when you open the images in an image editor and switch between them quickly back and forth. If you want to do that, use the following two images:
> - `edl-abs-linear-depth-different-k-8.webp`
> - `edl-signed-abs-linear-depth-different-k-8.webp`

In our example images, the differences were not that clear because our view wasn't too close to the pointcloud. However, the closer we get, the worse it gets:

> 💡 For the following screenshots, we have used `K = 1`.

![EDL absolute linear depth – closeup view – displaced geometry](edl-abs-depth-closeup-k-1-displaced-geometry.webp)

The whole "geometry" coming from pixels of points behind the camera is messed up a bit. Probably the most noticeable is it on stairs in the top right part of the image.

See in comparison the same view, but rendered using the signed solution:

![EDL signed absolute linear depth – closeup view – correct geometry](edl-abs-depth-closeup-k-1-correct-geometry.webp)

The geometry is (looks) completely correct.

### Shifting linear depth by near plane value

We'll build on the previous solutions using the absolute linear depth ([Absolute linear depth](#absolute-linear-depth), [Signed absolute linear depth](#signed-absolute-linear-depth-solution)), but instead of using the absolute depth, we transform it by the near plane value so that the values "start" at the near plane. By doing this, we remove the local extreme for linear depths around `0`:

> 💡 Since we have shifted depths above `0` and no longer work with absolute depth, using sign of the original linear depth value is no longer relevant (like it was in **Signed absolute linear depth** solution).

```glsl
// `uNear` is a float uniform and corresponds to our three.js camera's near plane, 
// i.e. it's being initialized to something like `camera.near`

void edlColorPass (inout vec4 fragmentColor)
{
  float K = 1.0;
  const float BIAS = 1.0;

  float d = vLinearDepth - uNear;

  fragmentColor.a = BIAS + log2(d + K);
}
```

> 💡 The role of `BIAS` variable is not important for our problem. You can read more about it in [Role of BIAS in EDL depth pass with shifted linear depth](#role-of-bias-in-edl-depth-pass-with-shifted-linear-depth).

To make this work, we have to also modify EDL **screen pass** shader itself. The problem is that we're now feeding different values to EDL algorithm – way smaller than before because we're substracting near plane depth from linear depth. This results in weak EDL response (the scene is "washed up"):

![EDL with shifted linear depth – no EDL gain adjust](edl-uNear-shift-no-gain-adjust.webp)

We have clearly introduced a dependency on the frustum size (near plane value).

> 💡 Technically, the dependency is on the far plane value, since frustum size is `far - near`, but in our case where `near = -far`, it's `far - (-far) = 2*far` = `2*(-near)`.

We can try to compensate for the frustum size. For our example testing pointcloud (which has far of `793.928` – so near is set to `-793.928`), increasing EDL "gain" constant by 100x from `300.0` to `30000.0` makes the scene appear normally again.

```glsl
// (fragment shader, screen pass for EDL)

// ...

// ❗ 300.0 is the original EDL gain constant
// (note: don't care about the whole formula now)
// 
// edlShade = exp (-res * 300.0 * uEdlStrength);

// ❗ ramped up constant
edlShade = exp (-res * 30000.0 * uEdlStrength);

// ...
```

> 💡 See [Testing pointcloud and view on screenshots](#testing-pointcloud-and-view-on-screenshots) for more info about the example pointcloud.

![EDL with shifted linear depth – 100x EDL gain adjust (far ~= 793)](edl-uNear-shift-gain-adjust-100x.webp)

It's worth noting that although the scene looks normally, it's a little bit darker. Here is the comparison between the unshifted version (`K = 1.0`) and current shift version:

![EDL with unshifted vs shifted linear depth – brightness difference](edl-no-shift-vs-shift-brightness.webp)

So, increasing EDL gain works, but not indefinitely. For our example, it still works if we increase `far` 10x to `7930.928` (by ramping up the EDL gain 1000x to `300_000.0`), but further increase (of both `far` and EDL gain) will ultimately lead to lose of the precision and we'll observe more or less apparent "banding".

This is how the scene looks with `far = 79_300.928` (EDL gain 10_000x, so `3_000_000.0`). Notice e.g. the bands at the top part of the scene (mainly on the pipes):

![EDL with shifted linear depth – 10_000x EDL gain adjust and losing precision (far ~= 79_300)](edl-uNear-shift-gain-adjust-10000x.webp)

The banding starts to be noticeable. And for closer views, it's very noticeable:

![EDL with shifted linear depth (10_000x EDL gain adjust, far ~= 79_300) – increasing EDL gain adjust and losing precision – closeup](edl-uNear-shift-gain-adjust-10000x-closeup.webp)

Just for completness, this is how the scene looks with `far = 793_000.928` (EDL gain 100_000x, so `30_000_000.0`)

![EDL with shifted linear depth – 100_000x EDL gain adjust (far ~= 790_300) and losing precision](edl-uNear-shift-gain-adjust-limit.webp)

I guess that the original approach (without shifting linear depth by near plane value) would have similar precision problems with points that are very far from the camera (either approaching far plane, or approaching near plane). However, it's kinda safe (I think..) to assume that such points would not get end up displaying in the view because they would be occluded by points closer to the camera. So original solution is practically safe in this regard.

> 💡 Technically, the original solution has also problems with precision even for points around the camera (= a bit in front of the camera, a bit behind), but they don't start to be noticeable until the far is around `793_000` in our example scene (and even then, it's still way better than previously shown closer view of our solution at far `79_300`). Luckily, `far` value of `793_000` is not common for pointclouds which are displayed in our app (that would be a pointcloud with size around `66km`), so it's okay.

We got rid of the local extreme which hassled us in the original approach, but now we're fighting precision. In our approach, the precision for points around the camera changes based on different frustum sizes – a consequence of using logarithmic values (the distribution of the precision is different).

> 💡 It's not logarithm's fault that we lose the precision, that's just how it is. Using logarithmic depths is a necessity.

See the following computations that demonstrate the precision loss on points that have linear depths `11.0` and `10.0` (image these going into the function producing EDL depths, i.e. that `void edlColorPass (inout vec4 fragmentColor)` we have shown earlier):

```
👉 far = 793.923:
log2(11.0 + 793.923) = 9.652706969484750 ~= 9.65270
log2(10.0 + 793.923) = 9.650913516007314 ~= 9.65091
Δ = log2(11.0 + 793.923) - log2(10.0 + 793.923)     = 0.00179345347743620200 ~= 0.001790

👉 far = 7930.923:
log2(11.0 + 7930.923) = 12.955272658108620 ~= 12.95527
log2(10.0 + 7930.923) = 12.955090991039281 ~= 12.95509
Δ = log2(11.0 + 7930.923) - log2(10.0 + 7930.923)   = 0.00018166706933975263 ~= 0.000180

👉 far = 79300.923:
log2(11.0 + 79300.923) = 16.275250142830170 ~= 16.27525
log2(10.0 + 79300.923) = 16.275231952574764 ~= 16.27523
Δ = log2(11.0 + 79300.923) - log2(10.0 + 79300.923) = 0.00001819025540683583 ~= 0.000018

(absolute) difference in Δ:
79300.923 vs 793.923  = 0.0017752632220293663 ~= 0.00177
7930.923  vs 793.923  = 0.0016117864080964495 ~= 0.00161
```

> 💡 We have simplified computations a bit. As you remember, when we're writing EDL depths, we actually add a tiny bias to the whole result, and small `K` into the logarithm. So technically, computations should have been e.g. `1.0 + log2(11.0 + 793.923 + 1.0)` and similar. But omitting these don't change the result.

For `far = 793.923`, logarithmic depth of linear depth `11.0` is ~ `9.65270`. For linear depth `10.0`, it's ~ `9.65091`. Difference between these logarithmic values is ~ `0.001800`.

But for `far = 7930.923` (10x bigger far), difference between these logarithmic values decreases ~ `0.000180` (10x less than original).

For `far = 79300.923` (100x bigger far), difference between these logarithmic values gets as low as ~ `0.000018` (100x less than original).

In other words, we have 10x less precision on 1 unit (usually meter) difference between point depths for `far = 7930.923`, and 100x less precision for `far = 79300.923`. By now, you probably see the pattern.

Contrast this with values for original solution (remember, we're interested now in points around the camera, so that's why we use depth of `11.0` and `10.0`):

```
👉 far = 793.923:
log2(11.0) = 3.4594316186372973  ~= 3.45943
log2(10.0) = 3.3219280948873620  ~= 3.32192
Δ = log2(11.0) - log2(10.0) = 0.13750352374993513 ~= 0.137503

👉 far = 7930.923:
... the same, far/near doesn't matter in the original solution ...

👉 far = 79300.923:
... the same, far/near doesn't matter in the original solution ...
```

The difference on 1 unit is `0.137503`! Way larger than in our solution, so it's no surprise that the original solution doesn't have any precision problems.

As we learn in the next chapter discussing an improved solution ([Shifting linear depth by near plane value corresponding to pointcloud size](#shifting-linear-depth-by-near-plane-value-corresponding-to-pointcloud-size)), majority of pointclouds (displayed in our app) are not big enough to have `far` that would trigger a significant precision loss. So precision loss is not an issue in practice – at least in context of rendering artifacts. However, it is an issue in context of zooming in/out and brightness, which we'll discuss next.

#### Brightness issues due to insufficient precision

For standard pointclouds, we won't run into rendering artifacts due to precision loss. But we'll have another problem which is related to (insufficient) precision – the more we zoom out, the darker EDL shade ("brightness" of the pointcloud) gets. And it gets way too dark. 

It's important to understand that adjusting EDL gain doesn't help us there. The problem is that a concrete EDL gain visuall works either for zoomed out views or closer views, but not both. Generally:
- lower EDL gain ➡️ closer views washed up, zoomed out okay
- higher EDL gain ➡️ closer views okay, zoomed out too dark

If we decrease it, zoomed out views are okay, but closer views would be too "washed up" (as we have seen earlier).

> 💡 We should also relate EDL gain adjustment to the near plane value somehow, because e.g. `10x` increase/decrease of EDL gain for scene with `near` set to `-793` (so `far` of `793`) will not work well for scene with different `near`. We'll do that for the next solution ([Shifting linear depth by near plane value corresponding to pointcloud size](#shifting-linear-depth-by-near-plane-value-corresponding-to-pointcloud-size)). For our current solution, we don't bother since the problem of brightness difference in closer vs zoomed out views is show-stopper anyway.

Okay, we understand what is the problem, but what is the role of precision in it? EDL algorithm works by comparing differences between depths of neigbor pixels. In zoomed out views, as the pointcloud gets smaller and thus **covers less pixels** for the "same parts" than before, differences between neighbor pixels change (generally, we can say that it's increased).

Look at the following screenshot which illustrates the situation. We have drawn 2 pixels (blue and red) which are quite apart in the closer view. However, when we zoom out (see the bottom right corner of the image), they will inevitably end up next to each other:

![Illustration – two pixels ending up next to each other when the view is zoomed out](edl-zoomed-out-views-less-pixels.webp)

> 💡 This is not an exact illustration – we have drawn those pixels manually over the screenshots. But that doesn't matter, the concept still holds.

Well, that's pretty much it. Since the pointcloud is rendered smaller, EDL being screen-space algorithm is affected. Differences between pixels changed, and the (im)precision kicks in, causing larger EDL response (shade/brightness). If we had more precision, differences would not change that much, so EDL response increase would be way smaller, so EDL response would not change that much as well.

Fortunately, there's a simple tweak to our solution which vastly improves the precision, and it would be a shame not to take advantage of it. The next chapter will discuss the tweak.

### Shifting linear depth by near plane value corresponding to pointcloud size

If we want to get rid of the local extreme (and consequently, get rid of the sharp transition with a strip and a band), we have to adjust the linear depth by the near plane value. But the larger the near plane is, the bigger precision loss we suffer.

Our near plane value is tied to the far plane value (`near = -far`). Far plane value is tied to the pointcloud size and normally in our app, it's initialized to something like 12x of the pointcloud size (`far = size * 12`). This means that for a pointcloud with `size = 66.16` (our testing pointcloud), the far is `793.928`, and near is thus `-793.928`.

> 💡 Size of the pointcloud = length of the diagonal of the pointcloud's tight bounding box.

Majory of pointclouds in practice have size `< 200` (world units are typically meters, so size `200` = `200` meters in the real world). Some larger pointclouds have size around `1000`. That would translate to `far = 12000` and `near = 12000`. That's a size where the precision is still okay (in context of rendering artifacts).

As soon as `far` hits `32800`, at least in our example scene, the banding starts to occur significantly (in closer views; distant views are still fine). That translates to pointcloud size around `2730`. Which is almost the triple size of some of the largest pointclouds, so as far as rendering artifacts go, we're probably fine. But there was that issue with brightness in closer vs zoomed out views.

Luckily, there's a simple tweak we can do which will greatly improve the precision. **Remember how we set camera `near` to `-far`? We do that so that points behind the camera can be displayed, which is necessary for an expected ortoghraphic view. But do we really need to have it as large as `-far`? Turns out – no, we don't!**

Consider the extreme case of camera being at the edge of the pointcloud, looking away from it (i.e. the pointcloud is entirely behind us). Which points from the pointcloud that are behind the camera should we be able to display? All of them, of course. But think for a second now: how far away they are from the camera? Well, they are at most pointcloud `size` far away (pointcloud `size` behind the camera)!

❗ So, the idea of the tweak is to set camera `near` to pointcloud `-size`.

From a purely conceptual standpoint, not using `near = -far` means that we won't produce expected orthographic experience for all **technically** possible views. For example, image the camera is positioned at the edge of the pointcloud like before, looking away from it. If we continue to go forward, then since our near plane extends just `-size` behind, more and more parts of pointcloud won't be able to be displayed. By the time we make `size` steps forward, nothing from the pointcloud could be displayed. That's clearly wrong, but does it really matter? 

No, it doesn't. The user won't ever end up in the situation like this. The usual camera navigation mode is Orbit, which makes the camera always look at the camera target, i.e. the camera target is in **front** of the camera (and ends up at the screen center, by the way). The camera target can be set directly only to some point from the pointcloud. This means that the camera will always look somewhat into the pointcloud, not away from it, so displaying at most `-size` of points behind is enough.

> 💡 Although it's possible to further change the chosen camera target position a bit by panning, that doesn't change anything – panning can change only "vertical" or "horizontal" position of the target, i.e. the pointcloud is still in front of the camera (even though it may actually slide out of the view due to the vertical/horizontal shift).

If the user is in Fly navigation mode (which is not used often), then they may turn around, look away from the pointcloud and start to move forward, ending up in the problematic situation we talked about. But why would they ever do that? In perspective view, they would be going into the void, seeing nothing but the background. In orthographic view, if `near = -far`, the effect on the view would be kinda like "infinite zoom" and even though it may be a desired view in some cases, doing this via Fly mode is just clunky. If `near = -size`, then they would – at first – see all the points behind the camera, and going forward, points from pointcloud behind the camera would start do disappear. That's a problem, but not in a practice.

So, using `near = -size` doesn't work for all technically possible views, but that's okay – it works for all practically possible views.

In practice, we set camera `near` to a slightly larger value then just `-size`, specifically to `-size * 1.2`. We do that for two reasons:
- there may be some application objects which span a bit outside of the pointcloud's spatial area (e.g. limitbox in some cases)
  - we don't want to have these objects "cut off" during rendering
- `1.2` is 10x smaller than `12` (multiplier used for computing `far` based on `size`)
  - we could of course choose `1.5` or something like that, but `1.2` should be enough for application objects to be safely rendered and `1.2` being 10x smaller than the multiplier for computing `far` gives us a "nice" relationship between `near` and `far`: `near` is 10x smaller than `far`

> 💡 We set `near` of the camera in JS/TS code, not in shaders, so no GLSL code to show.

By improving precision, our issue with brightness in closer vs zoomed out views got significantly better as well. It's now possible to find such EDL gain which produces visually okay brightness for both closer and zoomed out views.

One last important thing is to somehow relate EDL gain to the value of the `near` so the visuals are okay no matter the value of `near` (and consequently, no matter the size of pointcloud). That turned out to be quite tricky.

By testing on about 50 real pointclouds (ranging from sizes of `3` to almost `1000`, even though only about 3 of them were larger than `400`), I have found out a satisfactory solution, at least for pointclouds that were tested. We keep the original EDL gain constant (`300.0`), and multiply it by a factor derived from `near` value, ensuring that a certain minimum factor is always used:

```
// (fragment shader, screen pass for EDL)

// ...

// ❗
float gainScale = max(5.0, 5.0 * (-uNear / 1500.0));

float edlShade = exp (-res * 300.0 * gainScale * uEdlStrength);

// ...
```

To give you a better understanding what numbers the formula produce, here is a small table (`size` = pointcloud size):

| `size`    | `near`     | `gainScale` |
| --------- | ---------- | ----------- |
| `<= 1250` | `>= -1500` | `5.0`       |
| `2000`    | `-2400`    | `8.0`       |
| `3000`    | `-3600`    | `12.0`      |
| `4000`    | `-4800`    | `16.0`      |

> 💡 `size` = pointcloud size, `near` assumed to be set to `-size * 1.2`.

The formula is not very sophisticated.

Value of `5.0` for `gainScale` worked quite well for all tested pointclouds regardless of size, so I have decided to use it as a "safe" base, though but it was becoming clear that larger pointclouds may need a larger value. Since the largest pointcloud in our testing set of real pointclouds is just a shy of `1000`, I have done some searching and found a pointcloud from Netherlands (https://geotiles.citg.tudelft.nl/tiles/html/36FN2.html, tile 36FN2, AHN4 type) which has size ~ `3811` (near ~ `-4574`). The value produced for it by the formula works for it, so I guess we're good.

## Conclusion

The app allow users to choose from 2 EDL pass types:
- **Standard**
  - uses [Signed absolute linear depth](#signed-absolute-linear-depth-solution) solution for orthographic camera
  - uses the [original solution](#original-solution-and-its-problems) for perspective camera
- **Balanced**
  - uses [Shifting linear depth by near plane corresponding to pointcloud size](#shifting-linear-depth-by-near-plane-value-corresponding-to-pointcloud-size) solution for **both perspective and orthographic camera**

In dev builds, we also let users (developers) to choose **Original** pass (which uses the [original solution](#original-solution-and-its-problems) and is broken for negative nears).

The **Standard** pass type is the default one. Even though it suffers from sharp transition (black halo) around the camera position (i.e. linear depths around `0`), it's working for cameras with negative nears and at the same time, it's visually practically the same as the **Original** (for cameras with positive nears, it's even 100% same) and most importantly, different values of `near` (i.e. pointcloud sizes) doesn't affect the EDL shading (just as the **Original**). In other words, it's a safe bet.

Note that in case of perspective camera, we use the original formula. The [Signed absolute linear depth](#signed-absolute-linear-depth-solution) has mostly no effect because of positive nears, but because of `K` added into the logarithm (orthographic camera does that to avoid `0`), all EDL depths would end up slightly larger, and that would make points very close to the camera to have noticeably less shading (which looks bad). We don't need to avoid `0` in perspective, so we don't need that `K`. This means we can just use the original formula.

For the **Balanced** pass to work as expected, we assume that the app sets orthographic camera `near` to negative of the pointcloud size (something like `-size * 1.2` to be safe). The reason is mostly because the formula for EDL gain scale was made for that kind of `near`. And using larger `near` (e.g. `near = -far`) has problems anyway (mainly with brigtness in closer vs zoomed out views), so no reason to do that.

> 💡 Pointcloud size = length of diagonal of its tight bounding box. `PointCloudInfo` class lets you retrieve the size directly through its `getPointCloudDiagonalLength()` method.

Even though we don't need to shift depth when a perspective camera is used (since it has positive `near`), we do that. In other words, in **Balanced** pass (= [Shifting linear depth by near plane corresponding to pointcloud size](#shifting-linear-depth-by-near-plane-value-corresponding-to-pointcloud-size)) during EDL depth write, we **always** shift by orthographic camera's `near` size (regardless of active camera type). Naturally, we also always compute the EDL gain scale using the orthographic camera's near as well (in EDL screen pass). **This ensures that EDL shading looks the same in both perspective and ortographic views**.

> ❗ To ensure EDL shading looks the same when "Near clipping" of orthographic camera is turned on (i.e. user wants to use orthographic camera, but doesn't want to actually see points behind the current camera position – can be turned on from UI in Camera Settings; not used often since it's not very CAD-like behavior, but we provide that option), the shift must NOT be made using the current `near` value of the camera (which would be something like `0.1` when "Near clipping" is on), but `near` value of the camera when "Near clipping" is off.

You can see the GLSL code for final solution in [Final EDL algorithm used in the app (relevant parts)](#final-edl-algorithm-used-in-the-app-relevant-parts).

## Appendix

### Testing pointcloud and view on screenshots

Our main testing pointcloud was `/var/www/html/Peem/Prachovice-PCIM` (on G4D server). The view on (most of the) screenshots equals to the following camera properties:
- position: `-16.743123251634632,23.816064662123893,13.412786640529603`
- quaternion: `-0.09933036774998931,-0.4361066648320479,-0.048504769236060584,0.8930799193202568`
- camera target: `9.90078144843212,16.206268814815573,-7.363195314417634`

> 💡 Orthographic view (derived from perspective camera position and quaternion and target above) should yield the view on the screenshots.

For testing EDL on real pointclouds, it's better not to trying to find pointclouds that have EDL turned on (i.e. have no colors), but instead force rendering of pointcloud using a single color set to white. And of course, force EDL on. This is easiest done in the default application state (`defaultAppState.ts`). 

Relevant variables in application state:
- `displayQuality` – set to `DisplayQualityPresets.HIGH_QUALITY_EDL_ON_IN_CONVERTER`
- `singlePointColor` – set to `[1.0,1.0,1.0,1.0]`
- `useSinglePointColor` – set to `false`
- `cameraTargetVisible` – set to `false` so that camera target symbol won't get in the way
- `cameraOrthoNearType` – set to `OrthoCameraNearType.NEAR_SET_TO_NEGATIVE_POINTCLOUD_SIZE`
  - (should be already set to this by default)

It's also useful to turn off limitbox. You can do this easiest in `boxVolumeTypes.ts`, and in `DEFAULT_LIMITBOX`, set `visible` to `false`.

`EdlAndSplatPassMaterial.ts` contains a special method `_initEdlDebugMode()`  you can call to dispaly debug UI and keyboard controls for switching between EDL types etc. If you use that, you should also adjust `DebugText.ts` so it displays even in production builds.

### Computing vLinearDepth in GLSL

This is how `vLinearDepth` is computed:

```glsl
// (vertex shader, regular pass for rendering the pointcloud)

// ...

attribute vec4 position;
uniform mat4 modelViewMatrix;
varying float vLinearDepth;

// ...

void main()
{
  // ...
  
  mvPosition = modelViewMatrix * vec4 (position, 1.0);
  
  // ❗
  vLinearDepth = -mvPosition.z;
  
  // ...
}
```

For debugging purposes, you may want to compute this yourself on CPU side in JS:

```ts
/**
 * Computes linear depth of a point from the pointcloud for the given camera.
 * 
 * @param camera      camera rendering the scene
 * @param pointCloud  object representing the pointcloud
 * @param position    vector with position of the point (as stored in three.js attribute buffer; note that these points must NOT have point cloud world matrix applied!)
 * @returns           linear depth of a point at the given position 
 */
function compute_vLinearDepth(
  camera: Camera, 
  pointCloud: PointCloud,
  position: Vector3,
)
{
  const modelViewMatrix = new Matrix4().multiplyMatrices(camera.matrixWorldInverse, pointCloud.matrixWorld);

  const {x, y, z} = position;

  const mvPosition = new Vector4(x, y, z, 1.0).applyMatrix4(modelViewMatrix);

  const vLinearDepth = -mvPosition.z;
  
  return vLinearDepth;
}
```

The easiest way how to use this function is to call it inside `_createPointInfoItemsFromPointInformation()` in `PointInfo.tsx` which manages feature for displaying point information (like position) when you hover with mouse over the pointcloud (you can turn this feature on from the onscreen tools menu via `Other -> Point Info`).

```ts
class PointInfo extends Component
{
  // ...
  
  _createPointInfoItemsFromPointInformation (pointInformation: PointInformation)
  {
    // ...
    
    // alternatively, you can use the global variable `window.app`
    const appMain = this.props.viewerInterfaceForUi.getViewerInstance();
    
    const camera = appMain.masterCamera.getCameraThree();
    const pointCloud = appMain.pointCloud;
    // `positionRaw` contains point position before point cloud world matrix is applied
    const positionRaw = pointInformation.positionRaw;
    
    // ❗
    const vLinearDepthForHoveredPoint = compute_vLinearDepth(
      camera,
      pointCloud,
      positionRaw
    );
    
    // do something with `vLinearDepthForHoveredPoint`, e.g. add it to 
    // the list of displayed info about the point
    
    // ...
  }
  
  // ...
}
```

### Original EDL algorithm (relevant parts)

First, the pointcloud is rendered into a (float) texture. We call this normal/regular pass. During the pass, we write EDL information ("EDL depth" ~ logarithmic linear depth) into alpha of each fragment (`edlColorPass` function).

Then EDL screen pass runs. Being it screen pass, it goes through each pixel of the texture and the actual EDL algorithm runs (`response` function) and computes "EDL response" for the pixel. Then it makes some adjustments to the value and a final EDL shade is computed, which is then used for adjusting color of the pixel.

The result of the EDL screen pass is rendered onto the canvas as the final image.

**Relevant** parts of shaders and JS/TS code follows.

```glsl
// vertex shader – pointcloud rendering (normal/regular pass)

// ...

attribute vec3  position;              // position of the point
attribute vec3  color;                 // color of the point

uniform mat4    modelMatrix;           // often denoted as M; pointcloud world matrix
uniform mat4    modelViewMatrix;       // often denoted as MV; viewMatrix * modelMatrix (beware the multiplication order!)
uniform mat4    projectionMatrix;      // often denoted as P; camera projection matrix
uniform mat4    viewMatrix;            // often denoted as V; camera view matrix (inverse of its world matrix)

uniform float   uScreenWidth;          // rendering window width
uniform float   uScreenHeight;         // rendering window height

uniform float   uNear;                 // near plane of the camera
uniform float   uFar;                  // far plane of the camera

uniform bool    uUseOrthoCamera;       // true if orthographic camera is used for rendering

// ...

varying vec3    vColor;                // color of the point (fragment)
varying float   vLinearDepth;          // linear depth of the point (from the camera, in world units)

// ...

void main()
{
    // The usual transformation of a vertex.
    vec4 mvPosition    = modelViewMatrix * vec4 (position, 1.0);
    gl_Position        = projectionMatrix * mvPosition;

    // ...

    vLinearDepth  = -mvPosition.z;

    vColor = color;

    // ...
}
```

```glsl
// fragment shader – pointcloud rendering (normal/regular pass)

// ...

uniform mat4   projectionMatrix;
uniform float  uScreenWidth;
uniform float  uScreenHeight;

uniform float  uFov;
uniform float  uNear;
uniform float  uFar;

uniform bool   uUseOrthoCamera;

// ...

varying vec3   vColor;
varying float  vLinearDepth;

// ...

// ❗ writing EDL depths into alpha
void edlColorPass (inout vec4 fragmentColor)
{
    fragmentColor.a = log2 (vLinearDepth);
}

void main()
{
    // (simplified for showing part relevant to EDL)

    vec4 fragmentColor = vec4 (vColor, 1.0);

    edlColorPass (fragmentColor);

    gl_FragColor = fragmentColor;
}
```

```glsl
// vertex shader - EDL screen pass

// Beware that the following attributes are NOT attribute of
// a point cloud's vertices / points, but attributes of vertices of screen plane
// where we will write fragments to produce the final image.

// ...

attribute vec3 position;
attribute vec2 uv;

// ...

uniform   mat4 modelMatrix;
uniform   mat4 modelViewMatrix;
uniform   mat4 projectionMatrix;
uniform   mat4 viewMatrix;

// ...

varying   vec2 vUv; // coordinates of the current screen plane vertex into the texture where we rendered pointcloud in regular pass

// ...

void main()
{
  // just pass along the uv's of current vertex
  vUv = uv;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
}
```

```glsl
// (fragment shader, screen pass for EDL)

// ...

uniform float     uScreenWidth;
uniform float     uScreenHeight;

uniform vec2      uEdlNeighbors[edlNeighborCount]; // coordinates of neighbors in EDL algorithm
uniform float     uEdlStrength;                    // how much the EDL will affect the entire image (larger = more EDL lines, but also more "rough" look); e.g. 0.05 (0.01-0.2 is reasonable)
uniform float     uEdlRadius;                      // how thick the EDL lines will be; e.g. 3.2 (1-5 is reasonable)

uniform sampler2D uColorAndDepthMapEdl;            // image from EDL regular (color) pass, i.e. pointcloud regular pass where we rendered pointcloud (point colors into red, green, blue) and also wrote EDL depth into alpha

// ...

varying vec2      vUv;

// ...

uniform float     uOpacity;                        // opacity of the point

// ...

// ❗ the actual EDL algorithm
float response (const float depth)
{
    vec2 uvRadius = uEdlRadius / vec2(uScreenWidth, uScreenHeight);

    float sum = 0.0;

    // edlNeighborCount is a define injected automatically into the shader,
    // and possible values are powers of 2 - e.g. 4, 8, 16; 4 is typically sufficient
    for (int i = 0; i < edlNeighborCount; i++)
    {
        vec2 uvNeighbor = vUv + uvRadius * uEdlNeighbors[i];

        float neighbourDepth = texture2D (uColorAndDepthMapEdl, uvNeighbor).a;

        if (neighbourDepth != 0.0)
        {
            if (depth == 0.0)
            {
                sum += 100.0;
            }
            else
            {
                sum += max(0.0, depth - neighbourDepth);
            }
        }
    }

    return (sum / float(edlNeighborCount));
}

// ...

void main()
{
    vec4 colorEdl = texture2D (uColorAndDepthMapEdl, vUv);
    float depth = colorEdl.a;

    // ❗ computing EDL shade
    float res = response (depth);
    float edlShade = exp (-res * 300.0 * uEdlStrength);

    // those background pixels whose neighbors didn't end up adding anything
    // to EDL response (which means the pixel is not part of
    // the "outline highlight" against the background) - discard them,
    // we don't need them
    if ((depth == 0.0) && (res == 0.0))
    {
        discard;
    }

    // ❗ applying EDL shade
    gl_FragColor = vec4 (colorEdl.rgb * edlShade, 1.0);
} 
```

The EDL neighbors are actually coordinates of pixels that form a "circle" around the current pixel:

```ts
/**
 * Computes values of neighbors for EDL algorithm.
 *
 * @param   cntNeighbors   number of neighbors for EDL algorithm (should be power of two)
 */
function computeNeighbors (cntNeighbors: number): Float32Array
{
  const edlNeighbors = new Float32Array (2 * cntNeighbors);

  for (let c = 0; c < cntNeighbors; c++)
  {
    edlNeighbors[2 * c + 0] = Math.cos (2 * c * Math.PI / cntNeighbors);
    edlNeighbors[2 * c + 1] = Math.sin (2 * c * Math.PI / cntNeighbors);
  }

  return edlNeighbors;
}
```

For 4 neigbors, the `edlNeigbors` ends up as:

```
[1,0, 0,1, -1,0, 0,-1]
```

Basically, this means that neigbor pixels for the current pixel will be those that are on the left, on the right, above, and below the current pixel (`x` = current pixel, `N` = neigbor pixel):

```
 N
NxN
 N
```

For 8 neigbors:

```
[1,0, 0.707,0.707, 0,1, -0.707,0.707, -1,0, -0.707,-0.707, 0,-1, 0.707,-0.707]
```

This is approximately:

```
NNN
NxN
NNN
```

### Discarding fragments in the original EDL algorithm

Let's take a look how and why fragments/pixels are discarded in the EDL screen pass. This is the code related to discarding:

```glsl
// in EDL screen pass (fragment shader)
// (original EDL algorithm)

// ...

float depth = colorEdl.a;

// ...

if ((depth == 0.0) && (res == 0.0))
{
    discard;
}
```

Generally, we want to discard background pixels (those where nothing is rendered, i.e. no point from pointcloud projects to them, which also means that we never wrote EDL depth for them). However, it would be wrong to discard a background pixel straight away – EDL algorithm has an "outline" feature which highlights transition between background pixels and pixels where something is rendered (see [Huge sum in the EDL algorithm](#huge-sum-in-the-edl-algorithm)). 

For this feature to work, we **must** compute EDL response (i.e. run EDL algorithm) even for background pixels, since they actually may be part of that outline highlight (even though they are background pixels, their neighbors are not, which is the idea behind the higlight). If the EDL response ends up `> 0`, this means that the background pixel is part of outline highlight and should be rendered! If the response ends up `0`, it means that background pixel is not a part of outline highlight and only then can be safely discarded.

#### Theoretical problem with points that are 1.0 in front of the camera

I belive that the original solution has one theoretical problem related to discarding fragments. The problem is that it during writing of EDL depths, it may write `0` into the alpha. 

The original solution writes using `fragmentColor.a = log2 (vLinearDepth)` (let's ignore for a second that the logarithm blows up for negative depths), which means that for linear depth of `1.0`, it will write `0` into the alpha (since `log2(1.0)` is `0`). So pixels covered by points which are `1.0` in front of the camera (which are usually perfectly valid pixels since `near` is often set as low as `0.1`) will have alpha set to `0`, making them indistinguishable from true background pixels. 

> 💡 Note that even our slightly improved solution `fragmentColor.a = log2 (abs(vLinearDepth) + 1.0)` suffers from the same problem, though it now happens for linear depths of `0` (i.e. lying on the near plane of the camera).

Now the problem with such `0` is that "clashes" with background pixels' alpha that is also `0`. Background pixels, i.e. those where nothing got rendered, retain their "original" values (in all channels). In our case of rendering into a texture, the original value is `0`. In other words, the texture starts with `0` in all channels for each pixel. If nothing ends up being rendered in that pixel, well, it will retain that `0`. 

> 💡 I guess that if we, for some reason, somehow clear the texture before/after rendering using `gl` calls to other value than `0`, it will have that value.

So what is the problem? The problem is that since `log2(1.0)` is `0`, then (pixels covered by) points which are `1.0` in front of the camera will have alpha set to `0`. The original solution is half-way onto incorrectly discarding a valid pixel now. To discard it for sure, EDL response must end up as `0`. That happens e.g. when all neighbor pixels are either `1.0` in front of the camera as well, or are truly a background pixels:

```glsl
// in EDL screen pass (fragment shader), in response() function
// (original EDL algorithm)

// what did they think it does:
//   - processes non-background neighbor pixels (i.e. skips neighbor background pixels)
// what it actually does:
//   - processes non-background neighbor pixels, but won't process neighbor pixels of points 
//     that are 1.0 in front of the camera (i.e. skips neighbor background pixels, but also 
//     neighbor pixels of points that are 1.0 in front of the camera)
if (neighbourDepth != 0.0)
{
    // what did they think it does:
    //   - this is a background pixel
    // what it actually does: 
    //   - this is a background pixel or pixel of point that is 1.0 in front of the camera
    if (depth == 0.0)
    {
        sum += 100.0;
    }
    else
    {
        sum += max(0.0, depth - neighbourDepth);
    }
}
```

However, **this doesn't ever come up in practice** – probably because of the fact that depths ending up precisely as `1.0` is, due to how floats are stored in PC, a rare thing. And even if it does come up, incorrectly discarding few pixels at `1.0` is not a big deal.

### Role of BIAS in EDL depth pass with shifted linear depth

In our solution(s) that use shifted linear depth (when writing EDL depths), we use a `BIAS` variable when writing EDL depth:

```glsl
// in regular pointcloud pass (fragment shader)

void edlColorPass (inout vec4 fragmentColor)
{
  float K = 1.0;
  // ❗
  const float BIAS = 1.0;

  // 💡 note that we assume negative near, so `uNear < 0`
  float d = vLinearDepth - uNear;

  fragmentColor.a = BIAS + log2(d + K);
}
```

You may wonder what the variable is for. It's for distinguishing background pixels (where nothing is rendered) from regular pixels (where something is rendered) inside the function which computes EDL (`response`, in EDL screen pass).

The thing is, `log2(d + K)` can legitimely end up as `0`. Happens when `d + K = 1` (`log2(1) = 0`), and since `K = 1`, this means it happens when `d = 0`. And that happens when a point lies on the camera near plane. In practice, due to how floats are stored in PC, we will likely not run into such case, though.

Anyway, by adding `BIAS` into the equation, we ensure that for every pixel we get chance to write EDL depth (= non-background pixels), we never write `0`. This solves the (theoretical) issue which the original solution has with EDL depths being `1.0` in front of the camera (see [Theoretical problem with points that are 1.0 in front of the camera](#theoretical-problem-with-points-that-are-10-in-front-of-the-camera)).

### Huge sum in the EDL algorithm

You may have noticed a huge sum in the EDL algorithm:

```glsl
// in EDL screen pass (fragment shader), in response() function
// (original EDL algorithm)

if (neighbourDepth != 0.0)
{
    if (depth == 0.0)
    {
        // ❗
        sum += 100.0;
    }
    else
    {
        sum += max(0.0, depth - neighbourDepth);
    }
}
```

But what it actually does? It's for achieving the effect of outlining against background:

![EDL outline effect against the background (thanks to huge sum addition)](edl-sum-outline-effect.webp)

If we omit the line with adding the huge sum, we get no outline, which looks bad:

![EDL without outline effect against the background](edl-sum-no-outline-effect.webp)

> 💡 For darker backgrounds (like the default one used in the app), the both existence and absence of the outline effect is not very visible. But for brighter ones, it's very apparent.

The outlining works very simply – if the current pixel is considered as a background pixel, but (currently processed) neighbor pixel is not, this means we're at the "edge" between the background and pixel which contains rendered pointcloud. So we add a huge sum to the EDL response, and that will yield the desired effect.

### Far plane value

You may have noticed we haven't really paid much attention to value of camera's `far` plane. This is because it doesn't affect our problem. Far plane affects rendering of points in front of the camera and even original EDL has no problems with it.

I can imagine that if `far` is very large and some points near far plane end up rendered, their EDL may not look great, but in practice:
- the pointcloud will be zoomed out a LOT in that case – it will be very small, so messy EDL will actually not be visible
- for orthographic camera specifically, due to its projection nature, it's likely that nearer points will end up projecting onto the screen – chance of some far plane points making it onto the screen is very small

### JS/TS function for computing (simplified) EDL shade

The following function computes EDL shade for a given linear depth using the `BIAS + Math.log2((vLinearDepth - uNear) + K)` formula and **simplified** model for computing EDL response. It takes 2 linear depths (since EDL algorithm works by computing differences of EDL depths between pixels) and computes the (simplified) EDL shade as well as difference between whether we shift linear depth during EDL depth write or not.

I'm not sure if it's correct, but it was useful.

```ts
function computeSimplifiedEdlShadeDiff(
  linearDepth1,
  linearDepth2,
  near,
)
{
  if (near == null) throw new Error("You need to provide near.");
  if (near > 0) throw new Error("Near is expected to be negative.");

  function computeEdlDepth(vLinearDepth, uNear)
  {
    const K = 1.0;
    const BIAS = 1.0;

    return BIAS + Math.log2((vLinearDepth - uNear) + K);
  }

  const edlDepth1_noShift = computeEdlDepth(linearDepth1, 0);
  const edlDepth2_noShift = computeEdlDepth(linearDepth2, 0);
  const edlDepthDiff_noShift = edlDepth1_noShift - edlDepth2_noShift;

  const edlDepth1_shift = computeEdlDepth(linearDepth1, near);
  const edlDepth2_shift = computeEdlDepth(linearDepth2, near);
  const edlDepthDiff_shift = edlDepth1_shift - edlDepth2_shift;

  function computeSimplifiedEdlResponse (depthDiff)
  {
    // simplified: assuming pixel 1 is under pixel 2, using 4 neigbors, so 
    // 3 neigbors will have ~ depth as pixel 1 (so no diff), only the 4th 
    // neigbor will have the actual diff
    const res = (0 + 0 + 0 + depthDiff) / 4;

    return Math.exp(-res * 300.0);
  }

  const edlResponse_noShift = computeSimplifiedEdlResponse(edlDepthDiff_noShift);
  const edlResponse_shift = computeSimplifiedEdlResponse(edlDepthDiff_shift);

  const edlResponseDiff = edlResponse_noShift - edlResponse_shift;
  const edlResponseDiffRatio = edlResponse_noShift / edlResponse_shift;

  return {
    _edlResponseDiff: edlResponseDiff,
    _edlResponseDiffRatio: edlResponseDiffRatio,

    near,
    linearDepth1,
    linearDepth2,
    edlDepth1_noShift,
    edlDepth2_noShift,
    edlDepthDiff_noShift,
    edlDepth1_shift,
    edlDepth2_shift,
    edlDepthDiff_shift,
  };
}
```

### Final EDL algorithm used in the app (relevant parts)

```glsl
// fragment shader – pointcloud rendering (normal/regular pass)

// ...

// 💡 uniforms etc. are same except the `uNearOrthoCameraNotClipped`

uniform mat4   projectionMatrix;
uniform float  uScreenWidth;
uniform float  uScreenHeight;

uniform float  uFov;
uniform float  uNear;
uniform float  uFar;

// ❗ new uniform `uNearOrthoCameraNotClipped`
uniform float  uNearOrthoCameraNotClipped; // near plane of the orthographic camera (no matter whether it's actually active or not) when it's NOT near-clipped (in app, it's possible to turn on "near clipping" for ortho camera, which means it will have positive near, i.e. same as the perspective camera; this value corresponds to the near value when "near clipping" is off, which is the usual setting by the way)

// ...

varying vec3   vColor;
varying float  vLinearDepth;

// ...

// ❗ new if-define branches for new types of EDL passes
void edlColorPass (inout vec4 fragmentColor)
{
		#if defined(edl_pass_type_original)
		{
				fragmentColor.a = log2(vLinearDepth);
		}
		#elif defined(edl_pass_type_standard)
		{
				if (uNear < 0.0)
				{
				    const float K = 1.0;

				    fragmentColor.a = sign(vLinearDepth) * log2(abs(vLinearDepth) + K);
        }
        else
        {
            fragmentColor.a = log2(vLinearDepth);
        }    
		}
		#elif defined(edl_pass_type_balanced)
		{
				float d = vLinearDepth - uNearOrthoCameraNotClipped;

				const float BIAS = 1.0;
				const float K = 1.0;

				fragmentColor.a = BIAS + log2(d + K);
		}
		#endif
}

// 💡 same as before
void main()
{
    // (simplified for showing part relevant to EDL)

    vec4 fragmentColor = vec4 (vColor, 1.0);

    edlColorPass (fragmentColor);

    gl_FragColor = fragmentColor;
}
```

```glsl
// (fragment shader, screen pass for EDL)

// ...

// 💡 uniforms etc. same as in the original, except for the `uNearOrthoCameraNotClipped`

uniform float     uScreenWidth;
uniform float     uScreenHeight;

uniform vec2      uEdlNeighbors[edlNeighborCount]; // coordinates of neighbors in EDL algorithm
uniform float     uEdlStrength;                    // how much the EDL will affect the entire image (larger = more EDL lines, but also more "rough" look); e.g. 0.05 (0.01-0.2 is reasonable)
uniform float     uEdlRadius;                      // how thick the EDL lines will be; e.g. 3.2 (1-5 is reasonable)

uniform sampler2D uColorAndDepthMapEdl;            // image from EDL regular (color) pass, i.e. pointcloud regular pass where we rendered pointcloud (point colors into red, green, blue) and also wrote EDL depth into alpha

// ❗
uniform float     uNearOrthoCameraNotClipped;      // near plane of the orthographic camera (no matter whether it's actually active or not) when it's NOT near-clipped (in app, it's possible to turn on "near clipping" for ortho camera, which means it will have positive near, i.e. same as the perspective camera; this value corresponds to the near value when "near clipping" is off, which is the usual setting by the way)

// ...

varying vec2      vUv;

// ...

uniform float     uOpacity;                        // opacity of the point

// ...

void main()
{
		// 💡 same code except the `edlGainScale` addition and if-defined 
		// for balanced pass

		vec4 colorEdl = texture2D (uColorAndDepthMapEdl, vUv);
		float depth = colorEdl.a;

		float res = response (depth);

		// those background pixels whose neighbors didn't end up adding anything
		// to EDL response (which means the pixel is not part of
		// the "outline highlight" against the background) - discard them,
		// we don't need them
		if ((depth == 0.0) && (res == 0.0))
		{
				discard;
		}

    // ❗
		float edlGainScale = 1.0;

    // ❗
		#if defined(edl_pass_type_balanced)
		{
				// Empirically found that the scale should be always at least 5, 
				// for large pointclouds it's better to increase a bit. It's not 
				// a very sophisticated formula, but it kinda works.
				edlGainScale = max(5.0, 5.0 * (-uNearOrthoCameraNotClipped / 1500.0));
		}
		#endif     

    // ❗
		float edlShade = exp (-res * 300.0 * edlGainScale * uEdlStrength);

		// if we're NOT rendering splats, we can use color from EDL pass
		// as the final color
		gl_FragColor = vec4 (colorEdl.rgb * edlShade, uOpacity);
}
```

### Shifting orthographic camera position to keep positive near

A while after the whole final solution was completed, it occurred to me that there may be another solution, conceptually similar to [Shifting linear depth by near plane value corresponding to pointcloud size](#shifting-linear-depth-by-near-plane-value-corresponding-to-pointcloud-size).

Instead of shifting linear depth in shaders, we could shift back camera position (in JS/TS) along its view direction by size of the pointcloud. Then, everything would be in front of the camera. We could then have positive `near` (same as in perspective, i.e. something like `0.1`), and set `far` to `perspective far + pointcloud size` (or we could just use the perspective `far` as is, even though that would effectively reduce frustum size to `11 * pointcloud size` from `12 * pointcloud size`... probably no big deal, but it would be more conceptual to add that pointcloud size). With this setup, I guess we could use the original EDL solution.

However, I guess the result would be probably (roughly) the same as in the [Shifting linear depth by near plane value corresponding to pointcloud size](#shifting-linear-depth-by-near-plane-value-corresponding-to-pointcloud-size). Moreover, since a lot of things in the app depends on the "real" camera position (octree nodes visibility and loading, navigation controls, ...), we would need to perform the position shift on a separate orthographic camera (derived from the main one) which will be then used only for rendering (and probably raycasting). That sounds like a hassle and would likely complicate things in the whole app a lot.