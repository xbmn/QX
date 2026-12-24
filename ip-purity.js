// IP 纯净度查询 - Quantumult X event-interaction 脚本
// 用法: 在 QX [task_local] 添加:
// event-interaction https://raw.githubusercontent.com/xbmn/QX/main/ip-purity.js, tag=IP纯净度查询, img-url=checkmark.shield.system, enabled=true
// 数据源: ip-api.com + ipwho.is (免费, 无需 key)

const nodeName = ($environment && $environment.params) ? $environment.params : null;

function fetchJSON(url) {
  const req = { url: url };
  if (nodeName) req.opts = { policy: nodeName };
  return $task.fetch(req).then(r => {
    try { return JSON.parse(r.body); } catch (e) { return null; }
  }, () => null);
}

function checkSongZhong() {
  const req = { url: "https://www.google.com/search?q=test&hl=en", headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15" } };
  if (nodeName) req.opts = { policy: nodeName };
  return $task.fetch(req).then(r => {
    const body = r.body || "";
    if (body.indexOf("/sorry/") !== -1 || body.indexOf("unusual traffic") !== -1) return "被风控拦截";
    const patterns = [
      /"GL":"([A-Z]{2})"/,
      /"countryCode":"([A-Z]{2})"/,
      /google\.com\/search\?[^"]*gl=([A-Z]{2})/,
      /data-gl="([A-Z]{2})"/,
      /"hl":"[a-z-]+","gl":"([A-Z]{2})"/
    ];
    for (const p of patterns) {
      const m = body.match(p);
      if (m) return m[1] === "CN" ? "送中 (Google判定中国)" : "未送中 (Google判定 " + m[1] + ")";
    }
    if (body.indexOf("google.com.hk") !== -1) return "疑似送中 (跳香港)";
    if (body.indexOf("www.google.com") !== -1 && body.length > 1000) return "未送中 (页面正常)";
    return "无法判定";
  }, () => "检测失败");
}

Promise.all([
  fetchJSON("http://ip-api.com/json/?fields=status,country,city,isp,org,as,proxy,hosting,mobile,query"),
  fetchJSON("https://ipwho.is/"),
  checkSongZhong()
]).then(results => {
  const a = results[0] || {};
  const b = results[1] || {};
  const songzhong = results[2] || "无法判定";

  if (!a.query && !b.ip) {
    $done({ title: "IP纯净度查询", htmlMessage: "<p style=\"text-align:center\">查询失败, 检查节点是否连通</p>" });
    return;
  }

  const ip = a.query || b.ip || "-";
  const country = a.country || (b.country || "-");
  const city = a.city || (b.city || "-");
  const isp = a.isp || ((b.connection && b.connection.isp) || "-");
  const org = a.org || ((b.connection && b.connection.org) || "-");
  const asn = a.as || ((b.connection && b.connection.asn) ? "AS" + b.connection.asn : "-");

  let score = 100;
  const tags = [];

  if (a.hosting) { score -= 35; tags.push("机房IP"); }
  if (a.proxy) { score -= 35; tags.push("代理标记"); }
  if (b.security) {
    if (b.security.vpn) { score -= 20; tags.push("VPN"); }
    if (b.security.proxy) { score -= 15; tags.push("代理"); }
    if (b.security.tor) { score -= 30; tags.push("Tor"); }
    if (b.security.hosting) { score -= 20; tags.push("托管"); }
  }
  const orgLower = (org + " " + isp).toLowerCase();
  const dcKeywords = ["cloud", "hosting", "datacenter", "data center", "server", "vps", "amazon", "google cloud", "microsoft azure", "digitalocean", "linode", "vultr", "ovh", "hetzner", "alibaba", "tencent cloud"];
  for (const kw of dcKeywords) {
    if (orgLower.indexOf(kw) !== -1) { score -= 15; tags.push("云厂商"); break; }
  }
  if (a.mobile) { score += 5; tags.push("移动网络"); }
  if (tags.length === 0) tags.push("住宅/宽带");

  if (score > 100) score = 100;
  if (score < 0) score = 0;

  let level, color;
  if (score >= 85) { level = "极纯净"; color = "#34c759"; }
  else if (score >= 65) { level = "较纯净"; color = "#a3c614"; }
  else if (score >= 45) { level = "一般"; color = "#ff9500"; }
  else { level = "不纯净"; color = "#ff3b30"; }

  const html = [
    "<p style=\"text-align:center;font-size:22px;font-weight:bold;color:" + color + "\">" + score + " 分 · " + level + "</p>",
    "<p style=\"text-align:center\">--------------------------</p>",
    "<p style=\"text-align:center\"><b>出口IP:</b> " + ip + "</p>",
    "<p style=\"text-align:center\"><b>位置:</b> " + country + " " + city + "</p>",
    "<p style=\"text-align:center\"><b>类型:</b> " + tags.join(" / ") + "</p>",
    "<p style=\"text-align:center\"><b>ISP:</b> " + isp + "</p>",
    "<p style=\"text-align:center\">" + asn + "</p>",
    "<p style=\"text-align:center\"><b>送中:</b> " + songzhong + "</p>",
    nodeName ? "<p style=\"text-align:center;color:#ff3b30\">节点 ➟ " + nodeName + "</p>" : ""
  ].join("");

  $done({ title: "IP纯净度查询", htmlMessage: html });
});
