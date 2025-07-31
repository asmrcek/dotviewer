# Input events

In this chapter, we'll explain how input events (i.e. input from the user) is handled by the application. HTML/JS provides native event system for detecting events like `onMouseOver`, `onMouseOut`, `onMouseClick` etc., however, it's not sufficient for us as is. We need to capture all those events on application objects, which is a problem: HTML/JS doesn't know (and cannot know) about our application objects. It works with HTML elements, there's no way for it to know that `onMouseOver` happened on an application object. Thus, we need a custom event processing.

## Custom event processing

Currently, we have 3 input device: mouse, keyboard and touch (mobiles/tablets). We capture native events of those and do a custom event processing in their handlers. The following native events are captured:

 - Keyboard
	 - `onKeyDown`
	 - `onKeyUp` 
 - Mouse
	 - `onMouseDown`
	 - `onMouseUp`
	 - `onMouseMove`
	 - `onMouseWheel`
 - Touch
	 - `onTouchStart`
	 - `onTouchMove`
	 - `onTouchEnd`

You may have noticed that we don't capture some of available native events like `onMouseClick`. This is because capturing those isn't useful for us. For example, it's no use for us to capture `onMouseClick`, since it works only on HTML elements (i.e. the native `onMouseClick` carries an information about a HTML element on which the click happened). We have to implement `onMouseClick` manually (by using `onMouseDown`, `onMouseUp` and a custom logic). The similar principle applies also for some other events, like `onMouseDrag` and others.

We'll now briefly outline the solution how to implement onMouseClick to work for application objects:

```
const mouse = new Mouse();

// Register event handlers for native mouse events
// htmlElement = <html>, <body>, <canvas> or something
htmlElement.addEventListener ("mousemove", event =>  
{  
  fireEvent (mouse, "onMouseMove", event);  
});

htmlElement.addEventListener ("mousedown", event =>  
{  
  fireEvent (mouse, "onMouseDown", event);  
});

htmlElement.addEventListener ("mouseup", event =>  
{  
  fireEvent (mouse, "onMouseUp", event);  
});

class Mouse
{  
  onMouseMove (event)  
  {
    this.objectUnderMouse = detect an application object under the mouse, if any (we use three.js raycasting of scene where application objects are for this)

    fireEvent (this.objectUnderMouse, "onMouseMove", event);
  }  
  
  onMouseDown (event)
  {  
    if (this.objectUnderMouse)  
    {  
      this.objectUnderMouseAtMouseDown = this.objectUnderMouse;
      
      fireEvent (this.objectUnderMouse, "onMouseDown", event);
    }  
  }  
  
  onMouseUp (event)  
  {
    this.fireEvent (this.objectUnderMouse, "onMouseUp", event);
    
    if (this.objectUnderMouse === this.objectUnderMouseAtMouseDown)  
    {
      fireEvent (this, "onMouseClick", event);
 
      this.objectUnderMouseAtMouseDown = null;  
    }  
  }

  onMouseClick (event)
  {
    fireEvent (this.objectUnderMouseAtMouseDown, "onMouseClick ", event);
  }
}

function fireEvent (objectWithEventHandler, eventTypeAsString, event)
{
  // call the event handler on the object if the object implements it
  if (objectWithEventHandler[eventTypeAsString])
  {
    objectWithEventHandler[eventTypeAsString](event);
  }
}

```
The idea is that in `onMouseDown()`, which fires when a button is pressed down, we remember the current object under the mouse cursor. And in `onMouseUp()`, which fires when a button is released, we check whether the mouse is currently over the same object it was when the button was pressed down. If it is, it means the user has clicked on the object, and we fire `onMouseClick()` on that object. The `fireEvent()` function is a very important one: it checks whether the object actually implements the event handler (and does bunch of many other things in practice which we didn't include here) - this is very convenient. Otherwise, we would need to wrap every call with if condition to check whether an object implements an event, which would be pretty uncomfortable.

It probably goes without saying, but this example is heavily simplified. Real implementation of event handlers that appear this example is way more complex and involves calling of event handlers of other objects (like camera navigation), checking various conditions etc. However, I hope that now you understand the general principle behind custom event processing that happens in the application.

> **Note**: Detection of object under the mouse is done via three.js raycasting, i.e. it's NOT the same mechanism we use for picking points in the point cloud.

I want to emphasize that an event handler for native event ALWAYS dispatches the event to either Mouse, Keyboard our Touch class. These classes are then responsible for handling of the event and they decide what to do with the event - whether they forward it to some application object (that may implement events like onMouseOver(), ...) or not.
