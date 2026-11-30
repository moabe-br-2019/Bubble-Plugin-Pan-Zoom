function(instance, properties, context) {

    const data = instance.data;
    if (!data.pan) return;

    const factor = (typeof properties.factor === 'number' && properties.factor > 1) ? properties.factor : 1.25;
    const c = data.ownerCenter();

    if (properties.animate === false) {
        data.pan.zoomTo(c.x, c.y, factor);
    } else {
        data.pan.smoothZoom(c.x, c.y, factor);
    }

    data.schedulePublish();

}
