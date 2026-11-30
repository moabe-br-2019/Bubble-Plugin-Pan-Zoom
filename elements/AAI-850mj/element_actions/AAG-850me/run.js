function(instance, properties, context) {

    // Guarda a intenção: se o panzoom ainda não montou, o update aplica depois.
    instance.data.paused = false;

    if (instance.data.pan) instance.data.pan.resume();

    instance.publishState('ispaused', false);

}
