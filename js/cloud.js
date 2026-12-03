// 云服务接入层：只做一件事 —— 结局之后那面留言墙。
// 客户端只初始化一次，四个模块共用同一个实例。
import { publicConfig } from './cloud-config.js';

const TABLE = 'shiyi_notes';
const MAX = 40;

let client = null;

/** 惰性创建；SDK 没加载或初始化失败时抛出可读的错误，由 UI 兜住 */
function getClient() {
  if (client) return client;
  const W = globalThis.WorkBuddyCloud;
  if (!W || typeof W.createWorkBuddyCloud !== 'function') {
    throw new Error('离线：云服务组件没有加载');
  }
  client = W.createWorkBuddyCloud({
    endpoint: publicConfig.endpoint,
    oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
    publishableKey: publicConfig.publishableKey,
  });
  return client;
}

/** 把 SDK 的原生错误翻成能给人看的一句话 */
export function explain(err) {
  if (!err) return '不知道出了什么问题';
  const code = err.code || '';
  const msg = String(err.message || err || '');
  if (code === '42P01') return '留言墙还没建好（数据表不存在）';
  if (code === '42501') return '服务器不让自己写入（权限被拒）';
  if (code === '23514' || /check constraint/i.test(msg)) return `超过 ${MAX} 个字了，或者一个字都没写`;
  if (code === '23505') return '这句已经留过了';
  if (/fetch|network|Failed to fetch|Load failed|timeout/i.test(msg)) return '网络没连上，一会儿再试';
  if (/离线/.test(msg)) return msg;
  return '暂时没存上，一会儿再试';
}

/** 留一行字。成功返回刚写进去的那一行 */
export async function leaveNote(text, { stage = 9, minutes = null } = {}) {
  const body = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAX);
  if (!body) throw new Error('还没写字');

  const row = { body, stage };
  // 不写 null，交给列默认值；只有确实是有效时长才带上
  if (Number.isFinite(minutes) && minutes >= 1 && minutes <= 180) row.minutes = Math.round(minutes);

  const { data, error } = await getClient().database
    .from(TABLE)
    .insert(row)
    .select('id, body, created_at');

  if (error) throw error;
  return (Array.isArray(data) && data[0]) || null;
}

/** 最近留下的几行，最新的在最前 */
export async function recentNotes(limit = 8) {
  const { data, error } = await getClient().database
    .from(TABLE)
    .select('id, body, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

/** 一共多少人留过字。
 *  不用 select(count:'exact') —— HEAD 请求拿到的 Content-Range 在跨源下读不到，
 *  浏览器里 count 恒为 null。改走数据库函数，返回的是行数据，不受这个限制。 */
export async function totalNotes() {
  const { data, error } = await getClient().database.rpc('shiyi_note_count');
  if (error) throw error;

  let n = 0;
  if (typeof data === 'number') n = data;
  else if (Array.isArray(data)) {
    const row = data[0];
    n = typeof row === 'number' ? row : (row && Number(Object.values(row)[0])) || 0;
  } else if (data && typeof data === 'object') {
    n = Number(Object.values(data)[0]) || 0;
  }
  return Number.isFinite(n) ? n : 0;
}

export { MAX };
