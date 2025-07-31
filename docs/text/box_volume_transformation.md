# Box Volume transformation

Box volumes (such as limitbox) can be resized, moved and rotated. In this chapter, we'll look at some notes about how did we achieve such functionality.

## Resize and Move

When we want to change size of the box, we have 2 options:

 1. Modify the box geometry directly
 2. Modify the box's transformation matrix  

Modification of box geometry is uncomfortable, would involve a lot of re-computations (during resizing/move) and a bigger potential for errors. Modification of box's transformation matrix is a somewhat less uncomfortable and more flexible, so that's the approach we took.

So, how to implement resize and move? As for move, it's simple: just modify box's position (i.e. three.js `.position` property). Done. Resizing is more difficult. The size of a box may be expressed by changing its `.scale`. The problem for us is that when we increase the scale, the box size increases equally in all directions (and vice-versa when we decrease). However, most often we don't want to increase size of the entire box - we want to increase e.g. just width, just height, or just depth. Each face of box has a "handle" at its center. By dragging the handle, we can resize (or move) the box in handle's direction (which is fixed and depends on at which face the handle is located). It's hard to describe in text, but it's extremely simply when you see it - which I assume you did if you're reading this - so we won't explain it further. 

So back to our problem: we want to be able to resize box only in specific direction, and to arbitrary "side" (e.g. negative or positive, aka left or right). The trick to resizing to one side of the box is that we *scale* the entire box AND change it's *position* simultaneously. By scaling the box, both sides became longer, but by translating to one side, the final result is that it appears that only desired side of the box was resized. The equation for resizing, e.g. in X direction: `position.x = position.x + deltaX/2`

**Example:**
We'll want to increase the size of the box in the +x direction (to right) by 10. Illustration below:
```
<- direction of -x, direction of +x ->  
  
-10 -5  0  5  10  15  20  25  30  
     --------------  
     |     o      |  
     |------------|  
```

The position (i.e. center) of the box (o, indicating "origin") is on the x-position 5.  
So, we want to increase in the direction of +x (to right) by 10. Let's start by scaling. This is the result after scaling (adding `deltaX` to `box.scale`):  

```
-10 -5  0  5  10  15  20  25  30  
  ----------------------  
  |         o          |  
  |--------------------|  
```
Bad, since the scaling caused each side to increase by 5, not the one desired side to 10.
But now the trick: the translation comes into the play, and this is the result after applying translation of `deltaX/2 = 10/2 = +5`:  

```
-10 -5  0  5  10  15  20  25  30  
     ----------------------  
     |         o          |  
     |--------------------|  
```

Now that's what we have wanted! What essentially happened is that we have shifted the origin, making the illusion that only one side has been resized.
Compare the third ASCII image (above) with the first ASCII image to see that the box indeed visually resized only in one direction.

> **Note**: The actual implementation differs a bit. The naming is different:
scaleDiff = deltaX
positionDiff = deltaX/2
And also the ordering of translation/scale is little different due to the implementation reasons. We also deal with the fact that the box may be a rotated.

## Related source code files:
    ManipulationHandle.ts
	    .moveOrResizeBox()

## Rotation

Rotation is controlled by using three.js `TransformControls v2`. At the time of implementation (summer 2018), the TransformControls v2 have not yet been merged into three.js master, but they were available, so we grabbed it. The TransformControls also allow translation and scaling, but we handle those ourselves (see the section before), so we actually use them only for rotation. We tried our best to do as little modifications to the TransformControls code as possible (so it would be easy to update to new version) and mark the changes.
