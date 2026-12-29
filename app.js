/* كريستال جهاد — رسم المنتجات، فلتر الأقسام، ونافذة التفاصيل. */

(function () {
    'use strict';

    var products = window.PRODUCTS || [];
    var categories = window.CATEGORIES || [];
    var grid = document.getElementById('grid');
    var chipsBox = document.getElementById('chips');
    var countBox = document.getElementById('count');
    var dialog = document.getElementById('dialog');
    var closeBtn = document.getElementById('d-close');
    var current = 'all';
    var opener = null;

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function visibleProducts() {
        if (current === 'all') return products;
        return products.filter(function (product) { return product.category === current; });
    }

    function countLabel() {
        if (current === 'all') return products.length + ' منتجات';
        return visibleProducts().length + ' من ' + products.length + ' منتجات في القسم ده';
    }

    function renderChips() {
        chipsBox.textContent = '';
        categories.forEach(function (category) {
            var chip = el('button', 'chip', category.label);
            chip.type = 'button';
            chip.setAttribute('aria-pressed', String(category.value === current));
            chip.addEventListener('click', function () {
                if (current === category.value) return;
                current = category.value;
                renderChips();
                renderGrid();
            });
            chipsBox.appendChild(chip);
        });
    }

    function renderGrid() {
        grid.textContent = '';
        var list = visibleProducts();

        list.forEach(function (product) {
            var card = el('button', 'card');
            card.type = 'button';
            card.setAttribute('aria-haspopup', 'dialog');
            card.setAttribute('aria-label', 'تفاصيل ' + product.title);

            var frame = el('div', 'frame');
            var img = document.createElement('img');
            img.src = product.photo;
            img.alt = product.alt || product.title;
            frame.appendChild(img);

            frame.appendChild(el('span', 'num', String(product.number)));
            if (product.badge) frame.appendChild(el('span', 'badge', product.badge));

            card.appendChild(frame);
            card.appendChild(el('span', 'title', product.title));
            if (product.meta) card.appendChild(el('span', 'meta', product.meta));

            card.addEventListener('click', function () { openDialog(product, card); });
            grid.appendChild(card);
        });

        countBox.textContent = countLabel();
    }

    function openDialog(product, trigger) {
        opener = trigger;

        var photo = document.getElementById('d-photo');
        photo.textContent = '';
        var img = document.createElement('img');
        img.src = product.photo;
        img.alt = product.alt || product.title;
        photo.appendChild(img);
        photo.appendChild(el('span', 'num', String(product.number)));
        if (product.badge) photo.appendChild(el('span', 'badge', product.badge));

        document.getElementById('d-title').textContent = product.title;
        document.getElementById('d-meta').textContent = product.meta || '';
        document.getElementById('d-note').textContent = product.note || '';

        var details = document.getElementById('d-details');
        details.textContent = '';
        (product.details || []).forEach(function (row) {
            var wrap = document.createElement('div');
            wrap.appendChild(el('dt', null, row.label));
            wrap.appendChild(el('dd', null, row.value));
            details.appendChild(wrap);
        });

        document.body.style.overflow = 'hidden';
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        closeBtn.focus();
    }

    function closeDialog() {
        if (dialog.open && typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
    }

    closeBtn.addEventListener('click', closeDialog);

    dialog.addEventListener('close', function () {
        document.body.style.overflow = '';
        if (opener) opener.focus();
        opener = null;
    });

    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeDialog();
    });

    renderChips();
    renderGrid();
}());
