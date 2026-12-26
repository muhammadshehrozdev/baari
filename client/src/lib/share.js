export const inviteLink = (code) => `${window.location.origin}/join/${code}`;

// Opens WhatsApp with the text filled in; the person picks the chat and sends it themselves.
export const whatsAppLink = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function downloadJson(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Where to go after logging in. Only addresses inside this site are followed.
export const safeNext = (next) => (next && /^\/(?![/\\])/.test(next) ? next : '/home');
