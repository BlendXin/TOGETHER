// Enquiry form → WhatsApp. Builds a message from the form and opens WhatsApp
// addressed to the BlendX business number; the visitor just presses send.
(function () {
  const WHATSAPP = '919150307120';
  const form = document.getElementById('enquiry');
  if (!form) return;
  const error = document.getElementById('eq-error');
  form.addEventListener('input', () => { error.hidden = true; });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = (data.get('name') || '').toString().trim();
    const location = (data.get('location') || '').toString().trim();
    const who = data.get('who');
    const want = data.get('want');
    const message = (data.get('message') || '').toString().trim();

    const missing = [];
    if (!name) missing.push('your name');
    if (!location) missing.push('your location');
    if (!who) missing.push('whether you own a gym');
    if (!want) missing.push('what you are looking for');
    if (missing.length) {
      error.textContent = 'Please fill in ' + missing.join(', ') + '.';
      error.hidden = false;
      return;
    }
    error.hidden = true;

    const lines = [
      'Hi BlendX Automations, I have an enquiry about the protein shake vending machine.',
      '',
      'Name: ' + name,
      'Location: ' + location,
      'I am: ' + who,
      'Looking for: ' + want,
    ];
    if (message) lines.push('Message: ' + message);
    const url = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(lines.join('\n'));
    const win = window.open(url, '_blank', 'noopener');
    if (!win) window.location.href = url;
  });
})();
