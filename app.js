/* كريستال جهاد — قراءة المنتجات من شيت جوجل، فلتر الأقسام، ونافذة التفاصيل.
   المنتجات بتيجي من شيت "كريستال جهاد — المنتجات" على جوجل.
   لو الشيت مش راضي يحمّل، بنعرض الأمثلة المحفوظة في products.js. */

(function () {
    'use strict';

    var SHEET_KEY = '1cCblnxK2USpyXCZP3GNjoekDOk6pSr9roDmcw7YcVpk';
    var SHEET_GID = '0';
    var SHEET_TIMEOUT = 9000;

    var grid = document.getElementById('grid');
    var chipsBox = document.getElementById('chips');
    var countBox = document.getElementById('count');
    var dialog = document.getElementById('dialog');
    var closeBtn = document.getElementById('d-close');
    var callout = document.getElementById('examples-note');

    var products = [];
    var categories = [];
    var current = 'all';
    var opener = null;

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    /* ---------- الشيت ---------- */

    function jsonp(url, timeout) {
        return new Promise(function (resolve, reject) {
            var name = 'sheetCb' + Math.floor(Math.random() * 1e9);
            var script = document.createElement('script');
            var done = false;

            function finish(fn, arg) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                delete window[name];
                if (script.parentNode) script.parentNode.removeChild(script);
                fn(arg);
            }

            var timer = setTimeout(function () {
                finish(reject, new Error('timeout'));
            }, timeout);

            window[name] = function (payload) { finish(resolve, payload); };

            script.onerror = function () { finish(reject, new Error('network')); };
            script.src = url + '&tqx=responseHandler:' + name;
            document.head.appendChild(script);
        });
    }

    function cellValue(cell) {
        if (!cell) return '';
        if (cell.f != null && cell.f !== '') return String(cell.f);
        if (cell.v == null) return '';
        return String(cell.v);
    }

    /* رابط صورة جوجل درايف -> رابط صورة مباشر */
    function imageUrl(raw) {
        var url = (raw || '').trim();
        if (!url) return '';

        var id = null;
        var m = url.match(/drive\.google\.com\/file\/d\/([-_A-Za-z0-9]{10,})/);
        if (m) id = m[1];
        if (!id) {
            m = url.match(/[?&]id=([-_A-Za-z0-9]{10,})/);
            if (m) id = m[1];
        }
        if (id && /(drive|docs)\.google\.com/.test(url)) {
            return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1200';
        }
        if (/^\/\//.test(url)) return 'https:' + url;
        return url;
    }

    function findColumn(headers, names) {
        for (var i = 0; i < headers.length; i++) {
            var h = headers[i].replace(/[\s\u200f\u200e]/g, '');
            for (var j = 0; j < names.length; j++) {
                if (h === names[j]) return i;
            }
        }
        return -1;
    }

    function parseSheet(payload) {
        var rows = (payload && payload.table && payload.table.rows) || [];
        if (!rows.length) return [];

        var matrix = rows.map(function (row) {
            return (row.c || []).map(cellValue);
        });

        /* أول صف فيه "الاسم" هو صف العناوين */
        var headIndex = -1;
        for (var i = 0; i < matrix.length; i++) {
            if (matrix[i].some(function (v) { return v.trim() === 'الاسم'; })) { headIndex = i; break; }
        }
        var headers = headIndex >= 0 ? matrix[headIndex] : matrix[0];
        var start = headIndex >= 0 ? headIndex + 1 : 1;

        var cName = findColumn(headers, ['الاسم', 'اسم المنتج', 'المنتج']);
        var cCat = findColumn(headers, ['القسم', 'قسم']);
        var cPrice = findColumn(headers, ['السعر', 'سعر']);
        var cDetails = findColumn(headers, ['التفاصيل', 'تفاصيل', 'الوصف', 'وصف']);
        var cImage = findColumn(headers, ['رابطالصورة', 'الصورة', 'رابطالصوره', 'image', 'photo']);

        if (cName < 0) cName = 0;
        if (cCat < 0) cCat = 1;
        if (cPrice < 0) cPrice = 2;
        if (cDetails < 0) cDetails = 3;
        if (cImage < 0) cImage = 4;

        var out = [];
        for (var r = start; r < matrix.length; r++) {
            var row = matrix[r];
            var title = (row[cName] || '').trim();
            if (!title) continue;
            if (title === 'الاسم') continue;

            var cat = (row[cCat] || '').trim() || 'منتجات';
            var price = (row[cPrice] || '').trim();
            var details = (row[cDetails] || '').trim();
            var photo = imageUrl(row[cImage] || '');
            var isExample = title.indexOf('مثال') !== -1;

            var detailRows = [];
            if (cat) detailRows.push({ label: 'القسم', value: cat });
            if (price) detailRows.push({ label: 'السعر', value: price });
            if (details) detailRows.push({ label: 'التفاصيل', value: details });

            out.push({
                number: out.length + 1,
                category: cat,
                title: title,
                meta: price ? cat + ' • ' + price : cat,
                badge: isExample ? 'مثال' : '',
                note: details,
                photo: photo,
                alt: title,
                details: detailRows
            });
        }
        return out;
    }

    function sheetUrl() {
        return 'https://docs.google.com/spreadsheets/d/' + SHEET_KEY +
            '/gviz/tq?gid=' + SHEET_GID + '&headers=0';
    }

    /* ---------- العرض ---------- */

    function visibleProducts() {
        if (current === 'all') return products;
        return products.filter(function (product) { return product.category === current; });
    }

    function countLabel() {
        if (current === 'all') return products.length + ' منتجات';
        return visibleProducts().length + ' من ' + products.length + ' منتجات في القسم ده';
    }

    function buildCategories() {
        var seen = {};
        categories = [{ value: 'all', label: 'الكل' }];
        products.forEach(function (product) {
            if (!product.category || seen[product.category]) return;
            seen[product.category] = true;
            categories.push({ value: product.category, label: product.category });
        });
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
            img.loading = 'lazy';
            img.onerror = function () {
                img.remove();
                frame.appendChild(el('span', 'photo-missing', 'صورة قريبًا'));
            };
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
        img.onerror = function () {
            img.remove();
            photo.appendChild(el('span', 'photo-missing', 'صورة قريبًا'));
        };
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

    function show(list, fromSheet) {
        products = list;
        if (!products.length) return false;
        if (callout) callout.style.display = fromSheet ? 'none' : '';
        buildCategories();
        current = 'all';
        renderChips();
        renderGrid();
        return true;
    }

    function useFallback() {
        var fallback = window.PRODUCTS || [];
        show(fallback, false);
    }

    /* البداية: الأمثلة المحفوظة، وبعدين الشيت لو وصل */
    useFallback();

    jsonp(sheetUrl(), SHEET_TIMEOUT).then(function (payload) {
        var list = parseSheet(payload);
        if (list.length) show(list, true);
    }).catch(function () {
        /* الشيت مش راضي يحمّل — الأمثلة شغالة */
    });
}());
