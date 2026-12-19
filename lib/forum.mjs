import { randomBytes } from "node:crypto";
import { sql } from "./db.mjs";

const KINDS = new Set(["build", "question"]);

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanBody(value) {
  return String(value || "").replace(/\r\n/g, "\n").trim().slice(0, 4000);
}

export function threadProblem({ kind, title, body }) {
  if (!KINDS.has(kind)) return "Pick Builds or Questions.";
  if (title.length < 3) return "Give the post a title.";
  if (title.length > 120) return "Keep the title under 120 characters.";
  if (body.length < 1) return "Write the post.";
  if (body.length > 4000) return "Keep the post under 4000 characters.";
  return "";
}

export function replyProblem(body) {
  if (body.length < 1) return "Write a reply.";
  if (body.length > 4000) return "Keep the reply under 4000 characters.";
  return "";
}

export async function listThreads(kind) {
  const filter = KINDS.has(kind) ? kind : null;
  return sql(
    `select t.id, t.kind, t.title, t.body, t.created_at, a.login,
            (select count(*)::int from forum_replies r where r.thread_id = t.id) as replies
     from forum_threads t
     join accounts a on a.id = t.account_id
     where ($1::text is null or t.kind = $1)
     order by t.created_at desc
     limit 100`,
    [filter],
  );
}

export async function getThread(id) {
  const threads = await sql(
    `select t.id, t.kind, t.title, t.body, t.created_at, a.login
     from forum_threads t
     join accounts a on a.id = t.account_id
     where t.id = $1`,
    [id],
  );
  const thread = threads[0];
  if (!thread) return null;
  const replies = await sql(
    `select r.id, r.body, r.created_at, a.login
     from forum_replies r
     join accounts a on a.id = r.account_id
     where r.thread_id = $1
     order by r.created_at asc`,
    [id],
  );
  return { ...thread, replies };
}

export async function createThread(accountId, input) {
  const kind = String(input.kind || "");
  const title = clean(input.title, 120);
  const body = cleanBody(input.body);
  const problem = threadProblem({ kind, title, body });
  if (problem) return { error: problem };
  const id = randomBytes(12).toString("hex");
  await sql(
    "insert into forum_threads (id, account_id, kind, title, body) values ($1, $2, $3, $4, $5)",
    [id, accountId, kind, title, body],
  );
  return getThread(id);
}

export async function createReply(accountId, threadId, input) {
  const thread = await getThread(threadId);
  if (!thread) return { error: "That post is gone.", status: 404 };
  const body = cleanBody(input.body);
  const problem = replyProblem(body);
  if (problem) return { error: problem, status: 400 };
  const id = randomBytes(12).toString("hex");
  await sql(
    "insert into forum_replies (id, thread_id, account_id, body) values ($1, $2, $3, $4)",
    [id, threadId, accountId, body],
  );
  return getThread(threadId);
}
