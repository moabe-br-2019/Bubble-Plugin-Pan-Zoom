function(instance, properties, context) {

    const data = instance.data;

    const num = function (value, fallback) {
        return (typeof value === 'number' && !isNaN(value)) ? value : fallback;
    };

    // Todas as propriedades novas têm fallback, então o código funciona
    // mesmo antes de elas serem criadas no editor do plugin.
    data.config = {
        id: properties.id || '',
        smooth_scroll: properties.smooth_scroll !== false,
        min_zoom: num(properties.min_zoom, 0),
        max_zoom: num(properties.max_zoom, 0),
        initial_zoom: num(properties.initial_zoom, 1) > 0 ? num(properties.initial_zoom, 1) : 1,
        initial_x: num(properties.initial_x, 0),
        initial_y: num(properties.initial_y, 0),
        zoom_speed: num(properties.zoom_speed, 0),
        bounds: properties.bounds === true,
        bounds_padding: num(properties.bounds_padding, 0.05),
        require_ctrl: properties.require_ctrl === true,
        disable_keyboard: properties.disable_keyboard !== false,
        disable_double_click: properties.disable_double_click === true,
        allow_touch_clicks: properties.allow_touch_clicks !== false,
        enable_text_selection: properties.enable_text_selection === true,
        clip_parent: properties.clip_parent !== false,
        start_paused: properties.start_paused === true
    };
    data.wantedKey = JSON.stringify(data.config);

    if (!data.setup) {
        data.setup = true;
        data.pan = null;
        data.el = null;
        data.owner = null;
        data.ownerOverflow = null;

        // Uma action Pausar/Continuar pode ter rodado antes do primeiro update.
        if (typeof data.paused !== 'boolean') {
            data.paused = data.config.start_paused;
        }

        // States e eventos podem ainda não existir no editor do plugin.
        data.setState = function (name, value) {
            try { instance.publishState(name, value); } catch (e) {}
        };
        data.fire = function (name) {
            try { instance.triggerEvent(name); } catch (e) {}
        };

        data.publish = function () {
            if (!data.pan) return;
            const t = data.pan.getTransform();
            const zoomChanged = t.scale !== data.lastScale;
            data.lastScale = t.scale;
            data.setState('zoom', t.scale);
            data.setState('x', t.x);
            data.setState('y', t.y);
            if (zoomChanged) data.fire('zoom_changed');
        };

        // 'transform' dispara a cada frame; publica só quando o movimento assenta.
        data.schedulePublish = function () {
            clearTimeout(data.publishTimer);
            data.publishTimer = setTimeout(data.publish, 100);
        };

        data.applyTransform = function (x, y, scale) {
            if (!data.pan) return;
            data.pan.zoomAbs(0, 0, scale > 0 ? scale : 1);
            data.pan.moveTo(x, y);
        };

        // Centro do pai em coordenadas de tela, usado pelas actions de zoom.
        data.ownerCenter = function () {
            const r = data.owner.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        };

        data.unmount = function () {
            clearTimeout(data.publishTimer);
            if (data.pan) {
                data.pan.dispose();
                data.pan = null;
            }
            if (data.owner && data.ownerOverflow !== null) {
                data.owner.style.overflow = data.ownerOverflow;
            }
            data.el = null;
            data.owner = null;
            data.ownerOverflow = null;
            data.key = null;
            data.setState('is_panning', false);
            data.setState('is_ready', false);
        };

        data.mount = function () {
            const config = data.config;
            const el = config.id ? document.getElementById(config.id) : null;

            // Alvo fora do DOM (ainda não renderizado, invisível ou ID errado).
            if (!el || !el.parentElement) {
                if (data.pan) data.unmount();
                return;
            }

            if (typeof panzoom !== 'function') {
                console.warn('[Pan-zoom] biblioteca panzoom não carregada.');
                return;
            }

            const sameElement = data.pan && data.el === el && data.owner === el.parentElement;
            if (sameElement && data.key === data.wantedKey) return;

            // Mesma instância com opções novas: mantém a posição atual.
            let start = { x: config.initial_x, y: config.initial_y, scale: config.initial_zoom };
            if (sameElement) {
                const t = data.pan.getTransform();
                start = { x: t.x, y: t.y, scale: t.scale };
            }
            if (data.pan) data.unmount();

            const options = {
                enableTextSelection: config.enable_text_selection,
                // Não inicia pan ao clicar em campos de formulário.
                beforeMouseDown: function (e) {
                    return !!(e.target && e.target.closest &&
                        e.target.closest('input, textarea, select, [contenteditable="true"]'));
                }
            };
            if (!config.smooth_scroll) options.smoothScroll = false;
            if (config.min_zoom > 0) options.minZoom = config.min_zoom;
            if (config.max_zoom > 0 && config.max_zoom >= config.min_zoom) options.maxZoom = config.max_zoom;
            if (config.zoom_speed > 0) options.zoomSpeed = config.zoom_speed;
            if (config.bounds) {
                options.bounds = true;
                options.boundsPadding = config.bounds_padding;
            }
            if (config.disable_double_click) options.zoomDoubleClickSpeed = 1;
            if (config.disable_keyboard) {
                options.disableKeyboardInteraction = true;
                options.filterKey = function () { return true; };
            }
            if (config.require_ctrl) {
                options.beforeWheel = function (e) { return !(e.ctrlKey || e.metaKey); };
            }
            // Sem isso a biblioteca bloqueia cliques nos filhos em telas de toque.
            if (config.allow_touch_clicks) {
                options.onTouch = function () { return false; };
            }

            const pan = panzoom(el, options);
            data.pan = pan;
            data.el = el;
            data.owner = el.parentElement;
            data.key = data.wantedKey;

            // A biblioteca escuta os eventos no pai; ele precisa recortar o conteúdo.
            if (config.clip_parent) {
                data.ownerOverflow = data.owner.style.overflow;
                data.owner.style.overflow = 'hidden';
            }

            data.applyTransform(start.x, start.y, start.scale);
            data.lastScale = pan.getTransform().scale;

            pan.on('panstart', function () {
                data.setState('is_panning', true);
                data.fire('pan_started');
            });
            pan.on('panend', function () {
                clearTimeout(data.publishTimer);
                data.setState('is_panning', false);
                data.publish();
                data.fire('pan_ended');
            });
            pan.on('transform', data.schedulePublish);

            if (data.paused) pan.pause();

            data.setState('ispaused', data.paused);
            data.publish();
            data.setState('is_ready', true);
            if (!sameElement) data.fire('ready');
        };

        // O Bubble cria, remove e recria nós do DOM; reage quando o alvo muda.
        data.observer = new MutationObserver(function () {
            if (data.checkTimer) return;
            data.checkTimer = setTimeout(function () {
                data.checkTimer = null;
                const current = data.config.id ? document.getElementById(data.config.id) : null;
                const moved = current && current.parentElement !== data.owner;
                if (current !== data.el || moved) data.mount();
            }, 100);
        });
        data.observer.observe(document.body, { childList: true, subtree: true });

        data.setState('ispaused', data.paused);
        data.setState('is_ready', false);
        data.setState('is_panning', false);
    }

    data.mount();

}
