/* Native transport is limited to Biriba's fixed HTTPS API. No remote app code. */
const BiribaNative = (() => {
  const origin = 'https://biriba-online-beta.typical-weaver.workers.dev';
  const routes = new Set(['/api/create','/api/state','/api/join','/api/action','/api/profile','/api/cosmetics','/api/comment','/api/botStart','/api/botResult']);
  const plugin = name => {
    const cap = globalThis.Capacitor;
    if (!cap?.isNativePlatform?.()) return null;
    return cap.Plugins?.[name] ?? (cap.isPluginAvailable?.(name) ? cap.registerPlugin(name) : null);
  };
  async function request(path, options) {
    const url = new URL(path, origin);
    if (url.origin !== origin || !routes.has(url.pathname)) throw new Error('Unexpected Biriba API URL');
    const http = plugin('CapacitorHttp');
    if (!http) {
      if (globalThis.Capacitor?.isNativePlatform?.()) throw new Error('Native network unavailable');
      return fetch(path, options);
    }
    if (options.signal?.aborted) throw new Error('Request canceled');
    const ret = await http.request({
      url: url.href, method: options.method, headers: options.headers,
      ...(options.body ? {data: JSON.parse(options.body)} : {}),
      responseType:'json', connectTimeout:6500, readTimeout:6500, disableRedirects:true
    });
    if (options.signal?.aborted) throw new Error('Request canceled');
    return {ok:ret.status >= 200 && ret.status < 300,status:ret.status,
      json:async () => typeof ret.data === 'string' ? JSON.parse(ret.data) : ret.data};
  }
  async function share({title,text,url}) {
    const native = plugin('Share');
    if (native) { await native.share({title,text,url,dialogTitle:title}); return; }
    if (navigator.share) { await navigator.share({title,text,url}); return; }
    await copy(url);
  }
  async function copy(string) {
    if (plugin('Clipboard')) return plugin('Clipboard').write({string});
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(string);
    throw new Error('Clipboard unavailable');
  }
  function tap() {
    try { plugin('Haptics')?.impact({style:'LIGHT'}).catch(()=>{}); } catch (_) {}
  }
  function invite(code) {
    const url = new URL('/', origin);
    url.searchParams.set('room', code);
    return url;
  }
  return {request,share,copy,tap,invite};
})();
