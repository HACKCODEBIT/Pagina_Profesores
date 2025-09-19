// microcopy strings (centralizados para facilitar cambios)
const COPY = {
  noResults: 'No encontramos profesores. Prueba otro nombre o materia.',
  rateSuccess: '¡Gracias! Tu calificación fue publicada.',
  requireSelect: 'Selecciona al menos una puntuación (1-5).',
  networkError: 'Ocurrió un error. Revisa tu conexión e inténtalo de nuevo.'
};

const resultsEl = document.getElementById('results');
const searchEl = document.getElementById('search');
const modal = document.getElementById('modal');
const closeModal = document.getElementById('closeModal');
const profNameSpan = document.getElementById('profName');
const ratingForm = document.getElementById('ratingForm');
const errorEl = document.getElementById('error');

let selectedProfessor = null;
let starsState = {}; // {knowledge: 0, clarity:0,...}

function fetchProfessors(q='') {
  fetch('/api/professors?q=' + encodeURIComponent(q))
    .then(r => r.json())
    .then(data => renderResults(data))
    .catch(()=> {
      resultsEl.innerHTML = `<p class="small">${COPY.networkError}</p>`;
    });
}

function renderResults(data){
  if (!data.length) {
    resultsEl.innerHTML = `<p class="small">${COPY.noResults}</p>`;
    return;
  }
  resultsEl.innerHTML = '';
  data.forEach(p => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div>
        <h3>${escapeHtml(p.name)}</h3>
        <div class="meta">${escapeHtml(p.subject || '')}</div>
      </div>
      <div>
        <button class="btn" data-id="${p.id}">Ver / Calificar</button>
      </div>
    `;
    resultsEl.appendChild(card);
  });
  resultsEl.querySelectorAll('.btn').forEach(btn=>{
    btn.addEventListener('click', ()=> openProfile(btn.dataset.id));
  });
}

function openProfile(id){
  // mostrar modal y cargar datos
  fetch('/api/professors/' + id)
    .then(r => r.json())
    .then(payload => {
      selectedProfessor = payload.professor;
      profNameSpan.textContent = selectedProfessor.name;
      // reiniciar estado de estrellas y form
      ratingForm.reset();
      errorEl.hidden = true;
      starsState = {knowledge:0, clarity:0, punctuality:0, empathy:0};
      document.querySelectorAll('.stars').forEach(s=>{
        s.innerHTML = '';
        const name = s.dataset.name;
        for(let i=1;i<=5;i++){
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = '★';
          b.title = `${i} de 5`;
          b.addEventListener('click', ()=> setStar(name, i));
          s.appendChild(b);
        }
      });
      modal.setAttribute('aria-hidden', 'false');
    })
    .catch(()=> {
      alert(COPY.networkError);
    });
}

function setStar(name, value){
  starsState[name] = value;
  const container = document.querySelector(`.stars[data-name="${name}"]`);
  Array.from(container.children).forEach((b, idx) => {
    if (idx < value) b.style.color = '#f59e0b';
    else b.style.color = '';
  });
}

closeModal.addEventListener('click', ()=> modal.setAttribute('aria-hidden','true'));
modal.addEventListener('click', e => {
  if (e.target === modal) modal.setAttribute('aria-hidden','true');
});

ratingForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  // validar que al menos se hayan seleccionado valores
  const vals = ['knowledge','clarity','punctuality','empathy'].map(k => starsState[k] || 0);
  if (vals.some(v=> v < 1)) {
    errorEl.textContent = COPY.requireSelect;
    errorEl.hidden = false;
    return;
  }
  errorEl.hidden = true;
  const body = {
    author: ratingForm.author.value.trim() || null,
    knowledge: starsState.knowledge,
    clarity: starsState.clarity,
    punctuality: starsState.punctuality,
    empathy: starsState.empathy,
    comment: ratingForm.comment.value.trim() || null
  };
  fetch(`/api/professors/${selectedProfessor.id}/rate`, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(body)
  }).then(r => r.json())
    .then(resp => {
      if (resp.ok) {
        alert(COPY.rateSuccess);
        modal.setAttribute('aria-hidden','true');
        fetchProfessors(searchEl.value);
      } else {
        errorEl.textContent = resp.error || COPY.networkError;
        errorEl.hidden = false;
      }
    }).catch(()=> {
      errorEl.textContent = COPY.networkError;
      errorEl.hidden = false;
    });
});

// helpers
function escapeHtml(s){ return s ? s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') : '' }

searchEl.addEventListener('input', ()=> fetchProfessors(searchEl.value));
window.addEventListener('load', ()=> fetchProfessors());

function logout() {
  fetch('/api/logout', { method: 'POST' }).then(() => {
    window.location.href = '/index.html';
  });
}
