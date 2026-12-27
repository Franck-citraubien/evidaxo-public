// The site has no submission endpoint. Fields are unnamed so no form data can enter a URL.
const form = document.getElementById('contact-mail');
const subject = document.getElementById('subject');
const message = document.getElementById('message');
const help = document.getElementById('mail-help');
form.addEventListener('submit', event => {
  event.preventDefault();
  const topic = encodeURIComponent('Evidaxo – ' + subject.value);
  const body = encodeURIComponent(message.value.slice(0, 500).trim());
  help.textContent = 'Si votre messagerie ne s’ouvre pas, copiez votre texte et écrivez à contact@evidaxo.com.';
  window.location.href = 'mailto:contact@evidaxo.com?subject=' + topic + '&body=' + body;
});
form.querySelector('button').disabled = false;
form.hidden = false;
