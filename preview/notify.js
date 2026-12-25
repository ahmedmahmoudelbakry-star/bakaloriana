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
  var st = { enabled: false, hour: 19, minute: 0, timer: null, sw: null };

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
    } catch (e) {}
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ enabled: st.enabled, hour: st.hour, minute: st.minute }));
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
    arm();
  }

  function fallback(opts) {
    try { new Notification('بكالوريانا', opts); } catch (e) {}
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
    test: function () { fire(); return st.enabled; }
  };

  load();
  arm();
})();
