const API_KEY = "fc1fef96"; 
const API_URL = "https://www.omdbapi.com/";


const RANDOM_KEYWORDS = [
  "space","friendship","love","war","future","doctor","dream","spy",
  "galaxy","robot","detective","crime","adventure","king","queen",
  "magic","time","alien","classic","heist"
];


const TOP_RATED_IDS = [
  "tt0111161","tt0068646","tt0468569","tt0109830","tt0133093","tt0167260","tt0120737","tt1375666","tt0816692", 
  "tt0110912", "tt0120815"  
];

async function fetchJSON(params){
  const url = new URL(API_URL);
  params.apikey = API_KEY;
  Object.entries(params).forEach(([k,v]) => url.searchParams.set(k, v));

  const res = await fetch(url.toString());
  if(!res.ok) throw new Error(`Network error: ${res.status}`);
  const data = await res.json();
  if(data.Response === 'False'){
      throw new Error(data.Error || 'Unknown error');
  }
  return data;
}

function createEl(tag, attrs={}, ...children){
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([k,v]) => {
    if(k === 'class') el.className = v;
    else if(k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if(k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v);
  });
  for(const ch of children){
    if(typeof ch === 'string') el.appendChild(document.createTextNode(ch));
    else if(ch) el.appendChild(ch);
  }
  return el;
}

const resultsEl = document.getElementById('results');
const resultCountEl = document.getElementById('result-count');
const paginationEl = document.getElementById('pagination');
const detailsPanel = document.getElementById('details-panel');
const detailsEl = document.getElementById('details');
const popularEl = document.getElementById('popular');

const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const clearBtn = document.getElementById('clear-btn');
const imdbIdInput = document.getElementById('imdb-id-input');
const imdbIdBtn = document.getElementById('imdb-id-btn');

const navHome = document.getElementById('nav-home');
const navPopular = document.getElementById('nav-popular');
const navRandom = document.getElementById('nav-random');

const cardTmpl = document.getElementById('card-template');


function renderResultCount(total){
  if(!total){
    resultCountEl.textContent = '';
  }else{
    resultCountEl.textContent = `${Number(total).toLocaleString()} result(s)`;
  }
}

function renderPoster(src, alt){
  const img = createEl('img', {class: 'poster', alt: alt || 'Poster'});
  if(src && src !== 'N/A') img.src = src;
  else img.src = 'https://via.placeholder.com/400x600?text=No+Poster';
  return img;
}

function renderCard(movie){
  const node = cardTmpl.content.cloneNode(true);
  const art = node.querySelector('.card');
  const img = node.querySelector('.poster');
  const title = node.querySelector('.title');
  const meta = node.querySelector('.meta');
  const more = node.querySelector('[data-role="more"]');

  img.alt = `${movie.Title} poster`;
  img.src = (movie.Poster && movie.Poster !== 'N/A')
      ? movie.Poster
      : 'https://via.placeholder.com/400x600?text=No+Poster';
  title.textContent = movie.Title || 'Untitled';
  meta.textContent = `${movie.Type ? movie.Type.toUpperCase() : 'MOVIE'} • ${movie.Year || '—'}`;
  more.addEventListener('click', () => showDetailsById(movie.imdbID));

  return art;
}

function renderPagination(currentPage, totalResults, onPage){
  paginationEl.innerHTML = '';
  const totalPages = Math.ceil(totalResults / 10);
  if(totalPages <= 1) return;

  const windowSize = 5; 
  const start = Math.max(1, currentPage - Math.floor(windowSize/2));
  const end = Math.min(totalPages, start + windowSize - 1);
  const actualStart = Math.max(1, end - windowSize + 1);

  const makeBtn = (page, label=page) => {
    const btn = createEl('button', {class:'btn page-btn' + (page===currentPage?' primary':''), 'aria-label':`Go to page ${page}`}, String(label));
    btn.addEventListener('click', () => onPage(page));
    return btn;
  };

  if(currentPage > 1){
    paginationEl.append(makeBtn(1, '« First'));
    paginationEl.append(makeBtn(currentPage-1, '‹ Prev'));
  }
  for(let p=actualStart; p<=end; p++){
    paginationEl.append(makeBtn(p));
  }
  if(currentPage < totalPages){
    paginationEl.append(makeBtn(currentPage+1, 'Next ›'));
    paginationEl.append(makeBtn(totalPages, 'Last »'));
  }
}

function renderDetails(data){
  detailsPanel.classList.remove('hidden');
  const poster = renderPoster(data.Poster, `${data.Title} poster`);

  const list = createEl('div', {class:'detail-list'},
    row('Title', data.Title),
    row('Year', data.Year),
    row('Genre', data.Genre),
    row('Director', data.Director),
    row('Actors', data.Actors),
    row('Plot', data.Plot),
    row('IMDb Rating', data.imdbRating),
    row('Runtime', data.Runtime),
    row('Language', data.Language),
    row('Awards', data.Awards)
  );

  detailsEl.innerHTML = '';
  detailsEl.append(
    createEl('div', {}, poster),
    list
  );

  function row(k, v){
    return createEl('div', {class:'detail-row'},
      createEl('div', {class:'detail-key'}, k),
      createEl('div', {class:'detail-val'}, v || '—')
    );
  }
}


async function searchMovies(query, page=1){
  try{
    resultsEl.innerHTML = skeletons(8);
    detailsPanel.classList.add('hidden');
    renderResultCount();

    const data = await fetchJSON({ s: query, page });
    const items = data.Search || [];
    resultsEl.innerHTML = '';
    for(const m of items){
      resultsEl.append(renderCard(m));
    }
    renderResultCount(data.totalResults);
    renderPagination(page, Number(data.totalResults || 0), (p)=> searchMovies(query, p));
  }catch(err){
    resultsEl.innerHTML = errorBox(err.message);
    paginationEl.innerHTML = '';
    renderResultCount();
  }
}


async function showDetailsById(imdbID){
  try{
    detailsEl.innerHTML = skeletonDetails();
    detailsPanel.classList.remove('hidden');
    const data = await fetchJSON({ i: imdbID, plot: "full" });
    renderDetails(data);
    window.scrollTo({ top: detailsPanel.offsetTop - 16, behavior: 'smooth' });
  }catch(err){
    detailsEl.innerHTML = errorBox(err.message);
  }
}

async function discoverRandom(){
  const kw = RANDOM_KEYWORDS[Math.floor(Math.random()*RANDOM_KEYWORDS.length)];
  await searchMovies(kw, 1);
}


async function loadTopRated(){
  popularEl.innerHTML = skeletons(6);
  try{
    const results = await Promise.all(
      TOP_RATED_IDS.map(id => fetchJSON({ i: id }))
    );
    popularEl.innerHTML = '';
    for(const m of results){
      const card = renderCard(m);
      popularEl.append(card);
    }
  }catch(err){
    popularEl.innerHTML = errorBox(err.message);
  }
}


function errorBox(msg){
  return `<div class="panel" style="border-color:#3a2030;background:linear-gradient(180deg, rgba(255,0,76,.05), rgba(255,0,76,.03));">
    <strong>Oops!</strong> ${msg}
  </div>`;
}

function skeletons(count){
  return Array.from({length: count}).map(()=> `<div class="card" aria-hidden="true">
    <div class="poster-wrap" style="background:#0d111b"></div>
    <div class="card-body">
      <div style="height:1rem;background:#141a26;border-radius:6px;margin:.2rem 0;width:70%"></div>
      <div style="height:.85rem;background:#111724;border-radius:6px;margin:.2rem 0;width:50%"></div>
      <div style="height:2rem;background:#101624;border-radius:.7rem;margin-top:.4rem"></div>
    </div>
  </div>`).join('');
}

function skeletonDetails(){
  return `<div class="details" aria-hidden="true">
    <div style="aspect-ratio:2/3;background:#0d111b;border-radius:.75rem;border:1px solid var(--border)"></div>
    <div class="detail-list">
      ${Array.from({length:9}).map(()=> `<div class="detail-row">
        <div class="detail-key" style="height:1rem;background:#141a26;border-radius:6px"></div>
        <div class="detail-val" style="height:1rem;background:#111724;border-radius:6px"></div>
      </div>`).join('')}
    </div>
  </div>`;
}


searchForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const q = searchInput.value.trim();
  if(!q) return;
  searchMovies(q, 1);
});

clearBtn.addEventListener('click', ()=>{
  searchInput.value='';
  resultsEl.innerHTML='';
  paginationEl.innerHTML='';
  renderResultCount();
});

imdbIdBtn.addEventListener('click', ()=>{
  const id = imdbIdInput.value.trim();
  if(!id) return;
  showDetailsById(id);
});

navHome.addEventListener('click', ()=>{
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

navPopular.addEventListener('click', ()=>{
  document.getElementById('popular-panel').scrollIntoView({ behavior: 'smooth' });
});

navRandom.addEventListener('click', ()=>{
  discoverRandom();
});


loadTopRated();
searchMovies("Inception", 1);
