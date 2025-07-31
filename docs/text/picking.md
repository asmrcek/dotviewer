# Picking

TODO

How the picking works  
  
Example: we have picked point with global id = 18  
1) Look into Picking._pointToOctreeNodeMapping[18], we get reference to the octree node of picked point (octreeNode)  
2) How to find the point with global id 18 in the node buffers? Easily using these property stored in octreeNode:  
   ._firstPointIndex = this is the first global point index that is stored in the octreeNode /new property which we have thought up/  
3) We compute "local index" for the point in the octreeNode by: global id - _firstPointIndex  
4) Using the computed local index, we know exactly where the picked point lies in the octreeNode, so we know where to find its data in node buffers.  
  
Example layout of octreeNode:  
local index  | 0 | 1 | 2 | 3 | ... (these indices are naturally given, they are not physically stored)  
global index | 18 | 19 | 20 | 21 | ... (we make use of the fact that points have consecutive global ids, which is the same style as indexing 0, 1, 2, 3, ... so we can map it)  
._firstPointIndex = 18 (this is physically written in the octreeNode)

## Problems with the current approach

One problem with the current picking approach is that pickingId of a point isn't deterministic - it depends on node loading order, i.e. when a node with the point was loaded, since pickingIds are assigned sequentially:

Points in node will get pickingIds in range `<curPickingId, curPickingId + cntPointsInNode - 1>`. First point will get `curPickingId`, second point will get `curPickingId + 1`, ..., the last point will get `curPickingId + cntPointsInNode  - 1`.

    Example:
    (remember that pickingId 0 is reserved for "no point picked" situation)
    
    curPickingId = 1
    1st node loaded (5000 pts) -> points inside will get pickingId from 1 to 5001
    curPickingId = 5002
    2nd node loaded (600 pts) -> points inside will get pickingId from 5002 to 5601
    curPickingId = 5002
    3rd node loaded (2000 pts) -> points inside will get pickingId from 5002 to 5601

As you can see, if the load order is different, points will get different pickingId. The load order will be probably same for nodes in high levels of point cloud octree (the root node and maybe 1-2 highest levels), however, as soon as we descent into lower levels, the order is really unpredictable which nodes will be loaded depend on the current camera view.

Not having a deterministic pickingID means that we always have to pass around full point information from picking as soon as we pick a point. Another thing which may not be apparent at the first sight is that current picking approach works "only" for point clouds with < 2^32 points (~4 294 millions). That may not be a problem which we encounter in practice since cloud having 4 294 millions of points (AFTER conversion) would be an absolutely huge one, but still, you'll never know,

**Solution**
The solution to this problem may be to assign 2 picking ids per point - one picking id would identify octree node where the point belongs, and the second picking id would be the number of point in that node (i. e. if the point is stored as 3rd in the node, it would get id of 2). This would, of course, require 2 picking passes. The first pass would render all points from a node in a color according to their node picking id. The second pass would render points according to their individual picking ids. During the picking, we would first read the information from the first pass (to which node the point belongs), and then then the information from the second pass (which points from that node was actually picked). It will be also necessary to add a second pickingId attribute per point (+4B). I don't know how much of a slowdown would 2 picking passes be instead of 1 - I think it would be ok, though.

~~The advantage of this would be that we would no longer need to pass full point information obtained from picking - only picking ids would be necessary, since based on them, we would be always able to look up the correct point information~~ (see UPDATE below). This would be particularly useful for saving measurements - we'll no longer need to have point information stored (= sent to server during serialization of measurements), we could always look it up when we need. To prevent too-frequent lookups e.g. in measurements screen, I think it would be wise to increase limit for picking cache (to something like 1000 records).

**UPDATE:**
If the user haven't yet downloaded node with a point, we cannot lookup the point info. So in the end, we really have to always pass around full point information from picking. However, it may still be useful to have 2 picking passes and thus deterministic pickingIds and practically unlimited range of pickingIds.


