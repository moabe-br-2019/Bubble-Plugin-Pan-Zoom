function(instance, properties, context) {

    const data = instance.data;
    if (!data.pan) return;

    const scale = properties.scale;
    if (typeof scale !== 'number' || !(scale > 0)) return;

    const c = data.ownerCenter();

    if (properties.animate === false) {
        data.pan.zoomAbs(c.x, c.y, scale);
    } else {
        data.pan.smoothZoomAbs(c.x, c.y, scale);
    }

    data.schedulePublish();

}
