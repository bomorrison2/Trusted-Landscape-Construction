/* Gallery loader
   - assets/gallery/categories.json : the list of galleries (name, order, page, cover)
   - assets/gallery/gallery.json    : photos, per gallery (managed on upload.html)
   - assets/thumbs/...              : small copies of each photo for the grids.
     A photo with no thumbnail yet (e.g. a fresh upload) falls back to the full image.
   Category pages get their heading and photos from these files.
   The homepage gallery tiles are rebuilt from categories.json. */
(function () {
  function getJSON(path) {
    return fetch(path + '?v=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function clean(src) {
    return (src || '').replace(/\\/g, '/').replace(/^\.\//, '');
  }

  // assets/gallery/x/y.jpg -> assets/thumbs/gallery/x/y.jpg
  function thumbFor(src) {
    src = clean(src);
    if (/^assets\/(gallery|images)\/.+\.jpe?g$/i.test(src)) return 'assets/thumbs/' + src.slice(7);
    return src;
  }

  function setThumb(img, src) {
    var full = clean(src);
    var t = thumbFor(full);
    img.decoding = 'async';
    img.loading = 'lazy';
    if (t !== full) {
      img.onerror = function () { img.onerror = null; img.src = full; };
    }
    img.src = t;
    img.setAttribute('data-full', full);
  }

  // ---------- lightbox with previous / next ----------
  var lbList = [], lbIndex = 0;

  function ensureLightbox() {
    var lb = document.getElementById('lightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'lightbox';
      lb.className = 'lightbox';
      document.body.appendChild(lb);
    }
    if (!lb.getAttribute('data-ready')) {
      lb.innerHTML =
        '<button class="close" aria-label="Close">&times;</button>' +
        '<button class="lb-nav lb-prev" aria-label="Previous photo">&#8249;</button>' +
        '<img class="lightbox-content" id="lightbox-img" alt="">' +
        '<button class="lb-nav lb-next" aria-label="Next photo">&#8250;</button>' +
        '<div class="lb-counter"></div>';
      lb.setAttribute('data-ready', '1');
      lb.addEventListener('click', function (e) {
        if (e.target.classList.contains('lb-prev')) { show(lbIndex - 1); }
        else if (e.target.classList.contains('lb-next')) { show(lbIndex + 1); }
        else if (e.target.id !== 'lightbox-img') { close(); }
      });
      document.addEventListener('keydown', function (e) {
        if (!lb.classList.contains('open')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') show(lbIndex - 1);
        if (e.key === 'ArrowRight') show(lbIndex + 1);
      });
      var x0 = null;
      lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) show(lbIndex + (dx < 0 ? 1 : -1));
      });
    }
    return lb;
  }

  function show(i) {
    if (!lbList.length) return;
    lbIndex = (i + lbList.length) % lbList.length;
    var lb = ensureLightbox();
    var img = document.getElementById('lightbox-img');
    img.src = lbList[lbIndex];
    lb.querySelector('.lb-counter').textContent = (lbIndex + 1) + ' / ' + lbList.length;
    var single = lbList.length < 2;
    lb.querySelector('.lb-prev').style.display = single ? 'none' : '';
    lb.querySelector('.lb-next').style.display = single ? 'none' : '';
    lb.classList.add('open');
    lb.style.display = '';
    document.body.style.overflow = 'hidden';
  }

  function close() {
    var lb = document.getElementById('lightbox');
    if (lb) { lb.classList.remove('open'); lb.style.display = ''; }
    document.body.style.overflow = '';
  }
  window.closeLightbox = close;

  function wireGrid(grid) {
    var imgs = grid.querySelectorAll('.gallery-item img');
    lbList = [];
    imgs.forEach(function (img, i) {
      lbList.push(img.getAttribute('data-full') || img.src);
      img.onclick = function () { show(i); };
    });
  }

  function addItem(grid, photo, before) {
    var div = document.createElement('div');
    div.className = 'gallery-item';
    var img = document.createElement('img');
    img.alt = photo.caption || 'Project photo';
    setThumb(img, photo.src);
    div.appendChild(img);
    if (photo.caption) {
      var p = document.createElement('p');
      p.textContent = photo.caption;
      div.appendChild(p);
    }
    grid.insertBefore(div, before || null);
  }

  function pageFor(cat) {
    return cat.page || ('gallery.html?c=' + encodeURIComponent(cat.slug));
  }

  // ---------- homepage ----------
  function buildHomepage(homeGrid, cats, photos) {
    if (!cats || !cats.length) return;
    homeGrid.innerHTML = '';
    cats.forEach(function (cat) {
      var list = (photos && photos[cat.slug]) || [];
      var cover = list.length ? list[0].src : (cat.cover || 'assets/images/logo.png');
      var item = document.createElement('div');
      item.className = 'gallery-item';
      var a = document.createElement('a');
      a.href = pageFor(cat);
      var img = document.createElement('img');
      img.alt = cat.label;
      setThumb(img, cover);
      var p = document.createElement('p');
      p.textContent = cat.label;
      a.appendChild(img);
      a.appendChild(p);
      item.appendChild(a);
      homeGrid.appendChild(item);
    });
  }

  // ---------- category page ----------
  function buildCategoryPage(grid, cats, photos) {
    document.body.classList.add('photo-page');
    var slug = grid.getAttribute('data-category');
    if (!slug) {
      var m = location.search.match(/[?&]c=([^&]+)/);
      slug = m ? decodeURIComponent(m[1]) : '';
      grid.setAttribute('data-category', slug);
    }
    var section = grid.parentNode;
    var h2 = section.querySelector('h2');
    var cat = (cats || []).filter(function (c) { return c.slug === slug; })[0];
    if (cat) {
      if (h2) h2.textContent = cat.label;
      document.title = cat.label + ' Gallery - TLC Construction';
    }
    var list = (photos && photos[slug]) || [];
    var first = grid.firstElementChild; // newest first
    list.forEach(function (p) { addItem(grid, p, first); });

    // heading block: back link + photo count
    if (h2 && !section.querySelector('.gallery-head')) {
      var head = document.createElement('div');
      head.className = 'gallery-head';
      var back = document.createElement('a');
      back.className = 'back-link';
      back.href = 'index.html#gallery';
      back.innerHTML = '&#8592; All galleries';
      var count = document.createElement('p');
      count.className = 'gallery-count';
      var n = grid.querySelectorAll('.gallery-item').length;
      count.textContent = n + (n === 1 ? ' photo' : ' photos');
      section.insertBefore(head, h2);
      head.appendChild(back);
      head.appendChild(h2);
      head.appendChild(count);
    }
    wireGrid(grid);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var grid = document.querySelector('.gallery-grid[data-category]');
    var homeGrid = document.querySelector('#gallery .gallery-grid');
    if (grid) {
      document.body.classList.add('photo-page');
      // Any hard-coded images: fix backslash paths and use thumbnails
      grid.querySelectorAll('img').forEach(function (img) {
        setThumb(img, img.getAttribute('src'));
      });
    }
    if (!grid && !homeGrid) return;
    Promise.all([getJSON('./assets/gallery/categories.json'), getJSON('./assets/gallery/gallery.json')])
      .then(function (res) {
        var cats = res[0], photos = res[1] || {};
        if (grid) buildCategoryPage(grid, cats, photos);
        else if (homeGrid) buildHomepage(homeGrid, cats, photos);
      });
  });
})();
