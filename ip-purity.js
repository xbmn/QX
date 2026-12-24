// IP 纯净度查询 - Quantumult X 任务脚本
// 用法: 在 QX [task_local] 添加:
// event-interaction https://raw.githubusercontent.com/xbmn/QX/main/ip-purity.js, tag=IP纯净度查询, img-url=checkmark.shield.system, enabled=true
// 数据源: ip-api.com + ipwho.is (免费, 无需 key)
// 说明: 纯净度为多维度估算分, 非官方评级

function fetchJSON(url) {
  return $task.fetch({ url: url }).then(r => {
    try { return JSON.parse(r.body); } catch (e) { return null; }
  }, () => null);
}

Promise.all([
  fetchJSON("http://ip-api.com/json/?fields=status,country,city,isp,org,as,proxy,hosting,mobile,query"),
  fetchJSON("https://ipwho.is/")
]).then(results => {
  const a = results[0] || {};
  const b = results[1] || {};

  if (!a.query && !b.ip) {
    $notify("IP纯净度查询", "查询失败", "两个数据源都没返回, 检查节点是否连通");
    $done();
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

  let level;
  if (score >= 85) level = "极纯净";
  else if (score >= 65) level = "较纯净";
  else if (score >= 45) level = "一般";
  else level = "不纯净";

  const title = "纯净度 " + score + "分 · " + level;
  const subtitle = ip + " " + country + " " + city;
  const body = "类型: " + tags.join(" / ") + "\nISP: " + isp + "\n" + asn;

  $notify(title, subtitle, body);
  $done();
});
