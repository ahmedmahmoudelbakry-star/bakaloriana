// Daily study reminder for the web build.
// The browser can only show a notification while the page is open, so this
// keeps a timer armed for the reminder time and re-arms it for the next day.
// A service worker handles the same notification when a real push arrives.
(function () {
  var KEY = 'bakaloriana.reminder';
  var MESSAGES = [
    'يلا يا بطل، خلص امتحاناتك وما تنساش تراجع الوحدة',
    'امتحان واحد النهاردة يقربك خطوة من هدفك',
    'راجع الليلة دي، وبكرة هتشكر نفسك',
    'نقطة جديدة مستنياك، ادخل حل سؤال صح لأول مرة'
  ];
  var st = { enabled: false, hour: 19, minute: 0, timer: null, sw: null, due: 0, spacedNotify: true };

  function base() {
    var b = document.baseURI || location.href;
    return b.charAt(b.length - 1) === '/' ? b : b.replace(/[^/]*$/, '');
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      st.enabled = !!o.enabled;
      if (typeof o.hour === 'number') st.hour = o.hour;
      if (typeof o.minute === 'number') st.minute = o.minute;
      if (typeof o.due === 'number') st.due = o.due;
      if (typeof o.spacedNotify === 'boolean') st.spacedNotify = o.spacedNotify;
    } catch (e) {}
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        enabled: st.enabled, hour: st.hour, minute: st.minute,
        due: st.due, spacedNotify: st.spacedNotify
      }));
    } catch (e) {}
  }

  function supported() {
    return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
  }

  function permission() {
    try { return Notification.permission; } catch (e) { return 'denied'; }
  }

  function register() {
    if (!supported()) return Promise.reject(new Error('unsupported'));
    if (st.sw) return Promise.resolve(st.sw);
    return navigator.serviceWorker.register(base() + 'push-sw.js', { scope: base() })
      .then(function (reg) { st.sw = reg; return reg; });
  }

  function nextDelay() {
    var now = new Date();
    var at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), st.hour, st.minute, 0, 0);
    if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
    return at.getTime() - now.getTime();
  }

  function arm() {
    if (st.timer) { clearTimeout(st.timer); st.timer = null; }
    if (!st.enabled) return;
    st.timer = setTimeout(fire, nextDelay());
  }

  function fire() {
    if (!st.enabled) return;
    var body = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
    var opts = {
      body: body,
      icon: base() + 'icons/Icon-192.png',
      badge: base() + 'icons/Icon-192.png',
      tag: 'bakaloriana-daily',
      dir: 'rtl',
      lang: 'ar'
    };
    var show = function (reg) {
      if (reg && reg.showNotification) {
        return reg.showNotification('بكالوريانا', opts).catch(function () { fallback(opts); });
      }
      fallback(opts);
    };
    (st.sw ? Promise.resolve(st.sw) : register()).then(show, function () { fallback(opts); });
    if (st.spacedNotify && st.due > 0) {
      var spacedOpts = {
        body: 'عندك ' + st.due + ' سؤال مستحق في التكرار المتباعد، خلصهم في جلسة قصيرة',
        icon: opts.icon,
        badge: opts.badge,
        tag: 'bakaloriana-spaced',
        dir: 'rtl',
        lang: 'ar'
      };
      var showSpaced = function (reg) {
        if (reg && reg.showNotification) {
          return reg.showNotification('مراجعة النهاردة', spacedOpts).catch(function () { fallback(spacedOpts, 'مراجعة النهاردة'); });
        }
        fallback(spacedOpts, 'مراجعة النهاردة');
      };
      (st.sw ? Promise.resolve(st.sw) : register()).then(showSpaced, function () { fallback(spacedOpts, 'مراجعة النهاردة'); });
    }
    arm();
  }

  function fallback(opts, title) {
    try { new Notification(title || 'بكالوريانا', opts); } catch (e) {}
  }

  window.bakalorianaNotify = {
    supported: supported,
    permission: permission,
    enabled: function () { return st.enabled; },
    hour: function () { return st.hour; },
    minute: function () { return st.minute; },
    enable: function (hour, minute) {
      if (typeof hour === 'number') st.hour = hour;
      if (typeof minute === 'number') st.minute = minute;
      return register().then(function () {
        return Notification.requestPermission();
      }).then(function (perm) {
        if (perm !== 'granted') { st.enabled = false; save(); arm(); return perm; }
        st.enabled = true;
        save();
        arm();
        return 'granted';
      }).catch(function () { return 'error'; });
    },
    disable: function () {
      st.enabled = false;
      save();
      if (st.timer) { clearTimeout(st.timer); st.timer = null; }
      return true;
    },
    test: function () { fire(); return st.enabled; },
    setSpaced: function (due, notify) {
      st.due = typeof due === 'number' ? due : 0;
      st.spacedNotify = notify !== false;
      save();
      return true;
    },
    due: function () { return st.due; }
  };

  load();
  arm();
})();
