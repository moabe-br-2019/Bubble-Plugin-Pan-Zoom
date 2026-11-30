function(instance, properties, context) {

    // Guarda a intenção: se o panzoom ainda não montou, o update aplica depois.
    instance.data.paused = true;

    if (instance.data.pan) instance.data.pan.pause();

    instance.publishState('ispaused', true);

}
