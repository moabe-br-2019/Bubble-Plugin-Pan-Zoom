function(instance, properties, context) {

    const data = instance.data;
    if (!data.pan) return;

    // Volta para o zoom e a posição iniciais definidos nas propriedades.
    data.applyTransform(data.config.initial_x, data.config.initial_y, data.config.initial_zoom);

    data.schedulePublish();

}
