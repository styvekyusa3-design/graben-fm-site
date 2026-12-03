const cloud = window.grabenCloud;
const menuButton = document.getElementById('menuButton');
const navLinks = document.getElementById('navLinks');
const articlesGrid = document.getElementById('articlesGrid');
const journalGrid = document.getElementById('journalGrid');
const searchInput = document.getElementById('newsSearch');
const articleDialog = document.getElementById('articleDialog');
let articles = [];
let activeFilter = 'Tout';

function escapeHtml(value) {
  const element = document.createElement('div');
  element.textContent = value || '';
  return element.innerHTML;
}

function publicMediaUrl(path) {
  return path
    ? cloud.client.storage.from('graben-media').getPublicUrl(path).data.publicUrl
    : '';
}

function filteredArticles() {
  const query = searchInput.value.trim().toLowerCase();
  return articles.filter((article) => {
    const matchesFilter = activeFilter === 'Tout' || article.category === activeFilter;
    const searchable = `${article.title} ${article.excerpt} ${article.body}`.toLowerCase();
    return matchesFilter && (!query || searchable.includes(query));
  });
}

function renderArticles() {
  renderJournals();
  const filtered = filteredArticles();
  document.getElementById('articleCount').textContent = `${filtered.length} publication${filtered.length > 1 ? 's' : ''}`;
  if (!filtered.length) {
    articlesGrid.innerHTML = '<div class="empty-state">Aucune publication ne correspond à votre recherche.</div>';
    return;
  }

  articlesGrid.innerHTML = filtered.map((article, index) => `
    <article class="article-card">
      <div class="article-card-image">${article.imageUrl ? `<img src="${escapeHtml(article.imageUrl)}" alt="" loading="lazy">` : ''}<span class="article-card-tag">${escapeHtml(article.category)}</span></div>
      <div class="article-card-body">
        <small>${escapeHtml(article.date)} · ${escapeHtml(article.format)}</small>
        <h3>${escapeHtml(article.title)}</h3>
        <p>${escapeHtml(article.excerpt)}</p>
        <div class="article-card-actions">
          <button type="button" data-open="${index}">Lire l’article →</button>
          ${article.audioUrl ? `<button type="button" data-listen="${index}">Écouter ◉</button>` : '<span></span>'}
        </div>
      </div>
    </article>`).join('');
}

function renderJournals() {
  const journals = articles
    .map((article, index) => ({ article, index }))
    .filter(({ article }) => article.format === 'Journal vocal' && article.audioUrl);

  if (!journals.length) {
    journalGrid.innerHTML = '<div class="empty-state">Les journaux vocaux publiés depuis l’administration apparaîtront ici.</div>';
    return;
  }

  journalGrid.innerHTML = journals.map(({ article, index }, cardIndex) => `
    <article class="journal-card">
      <div class="journal-cover ${['orange-cover', 'blue-cover', 'dark-cover'][cardIndex % 3]}"><span>GRABEN<br><strong>FM</strong></span></div>
      <div class="journal-info">
        <small>${escapeHtml(article.date)} · Journal vocal</small>
        <h3>${escapeHtml(article.title)}</h3>
        <button class="listen-button" type="button" data-journal="${index}">▶ Écouter le journal</button>
      </div>
    </article>`).join('');
}

async function loadArticles() {
  const status = document.getElementById('cloudStatus');
  if (!cloud.isConfigured) {
    status.textContent = 'Le site doit être relié au projet Supabase pour afficher les publications partagées.';
    renderArticles();
    return;
  }
  if (cloud.error) {
    status.textContent = cloud.error;
    renderArticles();
    return;
  }

  status.textContent = 'Chargement des actualités…';
  const { data, error } = await cloud.client
    .from('articles')
    .select('id,title,category,format,excerpt,body,image_path,audio_path,audio_url,published_at')
    .eq('published', true)
    .order('published_at', { ascending: false });

  if (error) {
    status.textContent = `Impossible de charger les actualités : ${error.message}`;
    renderArticles();
    return;
  }

  articles = data.map((article) => ({
    id: article.id,
    title: article.title,
    category: article.category,
    format: article.format,
    excerpt: article.excerpt,
    body: article.body,
    date: new Date(article.published_at).toLocaleDateString('fr-FR'),
    imageUrl: publicMediaUrl(article.image_path),
    audioUrl: article.audio_url || publicMediaUrl(article.audio_path)
  }));
  status.textContent = articles.length ? '' : 'Aucune actualité publiée pour le moment.';
  if (articles.length) {
    document.getElementById('breakingTitle').textContent = articles[0].title;
    document.getElementById('breakingDate').textContent = `Publié le ${articles[0].date}`;
  }
  renderArticles();
}

menuButton.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});

navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  navLinks.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
}));

document.getElementById('newsFilters').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  activeFilter = button.dataset.filter;
  document.querySelectorAll('#newsFilters button').forEach((item) => item.classList.toggle('active', item === button));
  renderArticles();
});

searchInput.addEventListener('input', renderArticles);

document.getElementById('clearFilters').addEventListener('click', () => {
  searchInput.value = '';
  activeFilter = 'Tout';
  document.querySelectorAll('#newsFilters button').forEach((button) => button.classList.toggle('active', button.dataset.filter === 'Tout'));
  renderArticles();
  document.getElementById('actualites').scrollIntoView({ behavior: 'smooth' });
});

articlesGrid.addEventListener('click', (event) => {
  const openButton = event.target.closest('[data-open]');
  const listenButton = event.target.closest('[data-listen]');
  const button = openButton || listenButton;
  if (!button) return;
  const article = filteredArticles()[Number(button.dataset.open ?? button.dataset.listen)];
  openArticle(article, Boolean(listenButton));
});

journalGrid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-journal]');
  if (button) openArticle(articles[Number(button.dataset.journal)], true);
});

function openArticle(article, playAudio) {
  document.getElementById('articleDialogMeta').textContent = `${article.category} · ${article.date}`;
  document.getElementById('articleDialogTitle').textContent = article.title;
  const articleImage = document.getElementById('articleDialogImage');
  if (article.imageUrl) {
    articleImage.src = article.imageUrl;
    articleImage.hidden = false;
  } else {
    articleImage.removeAttribute('src');
    articleImage.hidden = true;
  }
  document.getElementById('articleDialogBody').textContent = article.body;

  const audio = document.getElementById('articleAudio');
  const audioMessage = document.getElementById('articleAudioMessage');
  audio.pause();
  audio.removeAttribute('src');
  audio.hidden = !article.audioUrl;
  audioMessage.textContent = '';
  articleDialog.showModal();
  if (!article.audioUrl || !playAudio) return;

  audio.src = article.audioUrl;
  audio.play().catch(() => {
    audioMessage.textContent = 'Le lecteur est prêt. Appuyez sur ▶ pour démarrer l’écoute.';
  });
}

document.getElementById('closeArticle').addEventListener('click', () => articleDialog.close());
articleDialog.addEventListener('close', () => {
  const audio = document.getElementById('articleAudio');
  audio.pause();
  audio.removeAttribute('src');
});

loadArticles();
