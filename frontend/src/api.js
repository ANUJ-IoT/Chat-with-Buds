const Base = import.meta.env.VITE_API_URL;

export async function registerUser({ name, email, password }) {
  const data = await fetch(`${Base}/authentication/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  }).then((res) => res.json());
  return data;
}

export async function validateUser({ name, password }) {
  const data = await fetch(`${Base}/authentication/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name, password }),
  }).then((r) => r.json());
  return data;
}

export async function searchUser({ username }) {
  const data = await fetch(
    `${Base}/users/search?username=${encodeURIComponent(username)}`,
    { credentials: "include" },
  );
  return await data.json();
}

export async function createConversations({ participant_id }) {
  const data = await fetch(`${Base}/conversations/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ participant_id }),
  });
  return await data.json();
}

export async function getConversations() {
  const data = await fetch(`${Base}/conversations`, { credentials: "include" });
  return data.json();
}

export async function getMessages(conversation_id) {
  const data = await fetch(`${Base}/messages/${conversation_id}`, {
    credentials: "include",
  });
  return data.json();
}

export async function sendMessages({ conversation_id, content }) {
  const data = await fetch(`${Base}/messages/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      conversation_id,

      content,
    }),
  });

  return data.json();
}

export async function deleteMessages(conversation_id) {
  const data = await fetch(`${Base}/messages/`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ conversation_id }),
  });
  return data.json();
}

export async function deleteChat(conversation_id) {
  const data = await fetch(`${Base}/conversations/`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ conversation_id }),
  });
  return data.json();
}

export async function resetPassword({ token, password }) {
  const data = await fetch(`${Base}/authentication/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });

  return await data.json();
}

export async function forgotPassword({ email }) {
  const data = await fetch(`${Base}/authentication/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });

  return await data.json();
}
