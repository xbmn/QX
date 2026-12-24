// IP 纯净度查询 - Quantumult X 任务脚本
// 用法: 在 QX [task_local] 添加:
// event-interaction https://raw.githubusercontent.com/xbmn/QX/main/ip-purity.js, tag=IP纯净度查询, img-url=checkmark.shield.system, enabled=true
// 然后在节点长按菜单里点「IP纯净度查询」即可查看当前节点出口 IP 的纯净度
// 数据源: ip-api.com (免费, 无需 key)

const url = "http://ip-api.com/json/?fields=status,message,country,countryCode,regionName,city,isp,org,as,proxy,hosting,mobile,query";

$task.fetch({ url: url }).then(response => {
  try {
    const data = JSON.parse(response.body);
    if (data.status !== "success") {
      $notify("IP纯净度查询", "查询失败", data.message || "未知错误");
      $done();
      return;
    }

    const flags = [];
    let score = 100;

    if (data.hosting) { flags.push("🏢 机房IP (hosting)"); score -= 40; }
    if (data.proxy) { flags.push("🕵️ 代理/VPN标记 (proxy)"); score -= 40; }
    if (data.mobile) { flags.push("📱 移动网络IP"); score += 10; }
    if (!data.hosting && !data.proxy) { flags.push("🏠 住宅/普通宽带IP"); }

    if (score > 100) score = 100;
    if (score < 0) score = 0;

    let level;
    if (score >= 90) level = "🟢 极纯净";
    else if (score >= 70) level = "🟡 较纯净";
    else if (score >= 50) level = "🟠 一般";
    else level = "🔴 不纯净 (机房/代理)";

    const title = "IP纯净度: " + score + "分 " + level;
    const subtitle = data.query + " · " + data.country + " " + data.city;
    const body = [
      "ISP: " + (data.isp || "-"),
      "组织: " + (data.org || "-"),
      "ASN: " + (data.as || "-"),
      flags.join("\n")
    ].join("\n");

    $notify(title, subtitle, body);
  } catch (e) {
    $notify("IP纯净度查询", "解析失败", String(e));
  }
  $done();
}, reason => {
  $notify("IP纯净度查询", "请求失败", reason.error || "网络错误");
  $done();
});
