// Minimal SPA with catalog, cart, tracking, and admin mock data

// Data store (seed + localStorage)
const DB_KEYS = { PRODUCTS: 'AB_products', CART: 'AB_cart', ORDERS: 'AB_orders', USERS: 'AB_users' };

function getStored(key, fallback){
  try{ return JSON.parse(localStorage.getItem(key)) ?? fallback; }catch{ return fallback; }
}
function setStored(key, value){ localStorage.setItem(key, JSON.stringify(value)); }

function seedIfEmpty(){
  const demoProducts = [
    {
      id: 'p1', title: 'AMD Ryzen 7 9800X3D 8-Core, 16-Thread Desktop Processor',
      price: 4499, stock: 15, category: 'CPU',
      images: [
        'https://images.unsplash.com/photo-1587202372775-98927b5951d0?q=80&w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1555618568-9e477a3b04b3?q=80&w=1200&auto=format&fit=crop'
      ],
      description: 'The world\'s fastest gaming processor powered by 3D V-Cache for elite performance.'
    },
    {
      id: 'p2', title: 'AMD Radeon RX 9060 XT', price: 4500, stock: 15, category: 'GPU',
      images: [
        'https://images.unsplash.com/photo-1619740455993-9d78c88ce429?q=80&w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1518779578993-ec3579fee39f?q=80&w=1200&auto=format&fit=crop'
      ],
      description: 'High-performance graphics for gaming and content creation.'
    },
    {
      id: 'p3', title: 'MSI PRO B760-P WiFi DDR4', price: 1500, stock: 20, category: 'Motherboard',
      images: [
        'https://images.unsplash.com/photo-1516245834210-c4c142787335?q=80&w=1200&auto=format&fit=crop'
      ],
      description: 'Reliable motherboard with WiFi for Intel 12th/13th gen.'
    },
    {
      id: 'p4', title: 'Intel Core i7-12700KF', price: 2000, stock: 18, category: 'CPU',
      images: [
        'https://images.unsplash.com/photo-1518779578993-ec3579fee39f?q=80&w=1200&auto=format&fit=crop'
      ],
      description: 'Powerful hybrid architecture for gaming and productivity.'
    }
  ];

  if(!localStorage.getItem(DB_KEYS.PRODUCTS)) setStored(DB_KEYS.PRODUCTS, demoProducts);
  if(!localStorage.getItem(DB_KEYS.CART)) setStored(DB_KEYS.CART, []);
  if(!localStorage.getItem(DB_KEYS.ORDERS)) setStored(DB_KEYS.ORDERS, []);
  if(!localStorage.getItem(DB_KEYS.USERS)) setStored(DB_KEYS.USERS, [
    { id: 'u1', name: 'ABDELHADI', email: 'cosacoabdo@gmail.com', role: 'Superadmin' },
    { id: 'u2', name: 'Client123', email: 'client1@gmail.com', role: 'Client' },
    { id: 'u3', name: 'client1234', email: 'client2@gmail.com', role: 'Client' }
  ]);
}

seedIfEmpty();

// Helpers
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const fmt = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 0 }).format(n);
const API_BASE = (location.protocol === 'file:' ? 'http://localhost:3000' : location.origin);
const api = (path) => `${API_BASE}${path}`;
const PLACEHOLDER_IMG = 'https://via.placeholder.com/600x400?text=Image+Unavailable';

function applyImageFallback(scope){
  const root = scope || document;
  root.querySelectorAll('img').forEach(img => {
    img.addEventListener('error', function onErr(){
      if(this.src !== PLACEHOLDER_IMG){ this.src = PLACEHOLDER_IMG; }
      this.removeEventListener('error', onErr);
    });
  });
}

function getProducts(){ return getStored(DB_KEYS.PRODUCTS, []); }
function getCart(){ return getStored(DB_KEYS.CART, []); }
function setCart(v){ setStored(DB_KEYS.CART, v); updateCartCount(); }
function getOrders(){ return getStored(DB_KEYS.ORDERS, []); }
function setOrders(v){ setStored(DB_KEYS.ORDERS, v); }
function getUsers(){ return getStored(DB_KEYS.USERS, []); }

function updateCartCount(){
  const count = getCart().reduce((s,i)=>s+i.qty,0);
  const el = $('#cartCount'); if(el) el.textContent = count;
}

// Routing
const routes = {
  '/': renderHome,
  '/products': renderProducts,
  '/product': renderProduct, // expects ?id=
  '/cart': requireAuthOptional(renderCart),
  '/track': renderTrack,
  '/admin': requireAuthRole('Superadmin', renderAdmin),
  '/orders': requireAuthRole('Superadmin', renderOrders),
  '/users': requireAuthRole('Superadmin', renderUsers),
};

function router(){
  const hash = location.hash.replace('#','') || '/';
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query || '');
  const view = $('#view');
  if(!routes[path]){ view.innerHTML = '<div class="text-center py-5">Not Found</div>'; return; }
  routes[path](view, params);
}

function requireAuthOptional(handler){
  return (container, params) => handler(container, params);
}

function requireAuthRole(role, handler){
  return (container, params) => {
    const user = JSON.parse(localStorage.getItem('auth_user')||'null');
    if(!user || (role && user.role !== role)){
      container.innerHTML = '<div class="py-5 text-center">Restricted. Please login as admin.</div>';
      return;
    }
    return handler(container, params);
  };
}

window.addEventListener('hashchange', router);
window.addEventListener('load', () => {
  $('#searchBtn')?.addEventListener('click', () => {
    const q = $('#searchInput').value.trim().toLowerCase();
    location.hash = '#/products?q=' + encodeURIComponent(q);
  });
  setupAuthUI();
  router();
  updateCartCount();
});

// Renderers
function renderHome(container){
  container.innerHTML = $('#tpl-home').innerHTML;
  const products = getProducts().slice(0,8);
  const grid = $('#homeProducts');
  grid.innerHTML = products.map(p => cardHTML(p)).join('');
  applyImageFallback(container);
}

function renderProducts(container, params){
  container.innerHTML = $('#tpl-products').innerHTML;
  const products = getProducts();
  const q = params.get('q');
  const categories = ['All', ...new Set(products.map(p=>p.category))];
  const catSel = $('#categoryFilter');
  catSel.innerHTML = categories.map(c=>`<option value="${c}">${c}</option>`).join('');
  const sortSel = $('#sortFilter');

  function apply(){
    let list = [...products];
    if(q){ list = list.filter(p => p.title.toLowerCase().includes(q.toLowerCase())); }
    const cat = catSel.value; if(cat && cat !== 'All') list = list.filter(p=>p.category===cat);
    const sort = sortSel.value;
    if(sort==='priceAsc') list.sort((a,b)=>a.price-b.price);
    if(sort==='priceDesc') list.sort((a,b)=>b.price-a.price);
    $('#productGrid').innerHTML = list.map(p => cardHTML(p)).join('');
    applyImageFallback(container);
  }
  catSel.addEventListener('change', apply);
  sortSel.addEventListener('change', apply);
  apply();
}

function renderProduct(container, params){
  container.innerHTML = $('#tpl-product').innerHTML;
  const id = params.get('id');
  const p = getProducts().find(x=>x.id===id);
  if(!p){ container.innerHTML = '<div class="py-5 text-center">Product not found</div>'; return; }

  $('#productImage').src = p.images[0];
  $('#productTitle').textContent = p.title;
  $('#productPrice').textContent = fmt(p.price);
  $('#productStock').textContent = p.stock;
  $('#productDesc').textContent = p.description;
  $('#thumbs').innerHTML = p.images.map((src,i)=>`<img src="${src}" class="img-thumbnail cursor-pointer" style="width:72px;height:72px;object-fit:cover" data-i="${i}">`).join('');
  $$('#thumbs img').forEach(img=>img.addEventListener('click', e=>{ $('#productImage').src = p.images[+e.currentTarget.dataset.i]; }));
  applyImageFallback(container);

  const qtyInput = $('#qty');
  $('#qtyMinus').onclick = ()=>{ qtyInput.value = Math.max(1, (+qtyInput.value||1)-1); };
  $('#qtyPlus').onclick = ()=>{ qtyInput.value = Math.min(p.stock, (+qtyInput.value||1)+1); };
  $('#addToCart').onclick = ()=>{
    const qty = Math.max(1, Math.min(p.stock, parseInt(qtyInput.value||'1',10)));
    addToCart(p.id, qty);
    location.hash = '#/cart';
  };
}

function renderCart(container){
  container.innerHTML = $('#tpl-cart').innerHTML;
  const listEl = $('#cartItems');

  function refresh(){
    const cart = getCart();
    if(cart.length===0){ listEl.innerHTML = '<div class="card p-4 text-center">Your cart is empty</div>'; }
    const products = getProducts();
    let subtotal = 0;
    listEl.innerHTML = cart.map(item => {
      const p = products.find(x=>x.id===item.id); if(!p) return '';
      const total = p.price * item.qty; subtotal += total;
      return `
        <div class="card shadow-sm-2">
          <div class="card-body d-flex align-items-center gap-3">
            <img src="${p.images[0]}" style="width:72px;height:72px;object-fit:cover" class="rounded">
            <div class="flex-fill">
              <div class="fw-semibold">${p.title}</div>
              <div class="text-secondary small">Price: ${fmt(p.price)} MAD</div>
            </div>
            <div class="input-group" style="max-width:160px;">
              <button class="btn btn-outline-secondary" data-act="dec" data-id="${p.id}">-</button>
              <input class="form-control text-center" value="${item.qty}" data-bind="qty-${p.id}">
              <button class="btn btn-outline-secondary" data-act="inc" data-id="${p.id}">+</button>
            </div>
            <div class="fw-semibold" style="width:120px;text-align:right">${fmt(total)} MAD</div>
            <button class="btn btn-outline-danger" data-act="rm" data-id="${p.id}"><i class="bi bi-trash"></i></button>
          </div>
        </div>`;
    }).join('');
    $('#cartSubtotal').textContent = fmt(subtotal) + ' MAD';
    $('#cartTotal').textContent = fmt(subtotal) + ' MAD';

    // wire actions
    listEl.querySelectorAll('[data-act]')
      .forEach(btn=>btn.addEventListener('click', onCartAction));
    applyImageFallback(container);
  }

  function onCartAction(e){
    const id = e.currentTarget.getAttribute('data-id');
    const act = e.currentTarget.getAttribute('data-act');
    const cart = getCart();
    const i = cart.findIndex(x=>x.id===id);
    if(i<0) return;
    if(act==='inc') cart[i].qty += 1;
    if(act==='dec') cart[i].qty = Math.max(1, cart[i].qty-1);
    if(act==='rm') cart.splice(i,1);
    setCart(cart);
    refresh();
  }

  $('#checkoutBtn').addEventListener('click', async () => {
    const cart = getCart();
    if(cart.length===0) return;
    const products = getProducts();
    const total = cart.reduce((s,ci)=>{
      const p = products.find(x=>x.id===ci.id); return s + (p ? p.price*ci.qty : 0);
    },0);

    // Call backend checkout to create order
    try{
      const res = await fetch(api('/api/checkout'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cart, total }) });
      if(!res.ok) throw new Error('Checkout failed');
      const data = await res.json();
      // Save a lightweight local copy for UI continuity
      const orders = getOrders();
      orders.push({ id: data.orderId, token: data.token, date: new Date().toISOString(), items: cart, status: 'Pending', total: data.total });
      setOrders(orders);
      setCart([]);
      // Open payment modal
      openPaymentModal({ orderId: data.orderId, token: data.token, amount: data.total });
    }catch(err){
      alert('Checkout error: ' + err.message);
    }
  });

  refresh();
}

function renderTrack(container, params){
  container.innerHTML = $('#tpl-track').innerHTML;
  const token = params.get('token') || (getOrders().slice(-1)[0]?.token);
  const order = getOrders().find(o=>o.token===token);
  $('#trackNumber').textContent = token || '—';
  $('#trackStatus').textContent = order?.status || 'No Order';
  const products = getProducts();
  let subtotal = 0;
  $('#trackItems').innerHTML = (order?.items||[]).map(ci=>{
    const p = products.find(x=>x.id===ci.id); if(!p) return '';
    const total = p.price*ci.qty; subtotal += total;
    return `<div class="card"><div class="card-body d-flex align-items-center gap-3">
      <img src="${p.images[0]}" style="width:60px;height:60px;object-fit:cover" class="rounded">
      <div class="flex-fill">
        <div class="fw-semibold">${p.title}</div>
        <div class="small text-secondary">Qty: ${ci.qty}</div>
      </div>
      <div class="fw-semibold">${fmt(total)} MAD</div>
    </div></div>`;
  }).join('');
  $('#trackTotal').textContent = fmt(subtotal) + ' MAD';
  applyImageFallback(container);

  // timeline
  const steps = ['Order Placed','Processing','Shipped','Delivered'];
  const activeIdx = order ? ['Pending','Processing','Shipped','Delivered'].indexOf(order.status) : 0;
  const tl = steps.map((s,i)=>`
    <div class="d-flex align-items-center" style="min-width:120px">
      <div class="dot ${i<=activeIdx?'active':''}"></div>
      <div class="ms-2 small ${i<=activeIdx?'':'text-secondary'}">${s}</div>
    </div>
    ${i<steps.length-1?`<div class="bar ${i<activeIdx?'active':''}"></div>`:''}
  `).join('');
  $('#timeline').innerHTML = tl;
}

function renderAdmin(container){
  container.innerHTML = $('#tpl-admin').innerHTML;
  const orders = getOrders();
  const revenue = orders.reduce((s,o)=>s+o.total,0);
  $('#adminTotalOrders').textContent = orders.length;
  $('#adminDelivered').textContent = orders.filter(o=>o.status==='Delivered').length;
  $('#adminPending').textContent = orders.filter(o=>o.status==='Pending').length;
  $('#adminRevenue').textContent = fmt(revenue) + ' MAD';

  const list = $('#adminProducts');
  const products = getProducts();
  list.innerHTML = products.map(p=>`
    <div class="card">
      <div class="card-body d-flex align-items-center gap-3">
        <img src="${p.images[0]}" style="width:56px;height:56px;object-fit:cover" class="rounded">
        <div class="flex-fill">
          <div class="fw-semibold">${p.title}</div>
          <div class="small text-secondary">Category: ${p.category} • Stock: ${p.stock}</div>
        </div>
        <div class="fw-semibold">${fmt(p.price)} MAD</div>
        <button class="btn btn-outline-secondary" data-edit="${p.id}"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-outline-danger" data-del="${p.id}"><i class="bi bi-trash"></i></button>
      </div>
    </div>`).join('');

  list.querySelectorAll('[data-del]').forEach(btn=>btn.addEventListener('click',()=>{
    const id = btn.getAttribute('data-del');
    const next = getProducts().filter(p=>p.id!==id);
    setStored(DB_KEYS.PRODUCTS, next);
    renderAdmin(container);
  }));
  applyImageFallback(container);

  $('#addProductBtn').addEventListener('click', () => {
    const id = 'p' + Math.random().toString(36).slice(2,7);
    const newP = { id, title: 'New Product', price: 1000, stock: 10, category: 'Components', images: ['https://images.unsplash.com/photo-1518779578993-ec3579fee39f?q=80&w=1200&auto=format&fit=crop'], description: 'Short description' };
    const ps = getProducts(); ps.unshift(newP); setStored(DB_KEYS.PRODUCTS, ps); renderAdmin(container);
  });
}

function renderOrders(container){
  container.innerHTML = $('#tpl-orders').innerHTML;
  const orders = getOrders();
  const products = getProducts();
  $('#ordersList').innerHTML = orders.map(o=>{
    const count = o.items.reduce((s,it)=>s+it.qty,0);
    return `<div class="card"><div class="card-body d-flex align-items-center gap-3">
      <div class="badge text-bg-secondary">#${o.id}</div>
      <div class="flex-fill">
        <div class="fw-semibold">${new Date(o.date).toLocaleString()}</div>
        <div class="small text-secondary">${count} items • Token: <code>${o.token}</code></div>
      </div>
      <div class="fw-semibold" style="width:140px">${fmt(o.total)} MAD</div>
      <select class="form-select" style="max-width:160px" data-status="${o.id}">
        ${['Pending','Processing','Shipped','Delivered'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}
      </select>
      <a href="#/track?token=${o.token}" class="btn btn-outline-primary"><i class="bi bi-box-seam"></i> Track</a>
    </div></div>`;
  }).join('');

  $$('#ordersList [data-status]').forEach(sel=>sel.addEventListener('change', e => {
    const id = e.currentTarget.getAttribute('data-status');
    const orders = getOrders();
    const i = orders.findIndex(o=>o.id===id);
    if(i>=0){ orders[i].status = e.currentTarget.value; setOrders(orders); }
  }));
}

function renderUsers(container){
  container.innerHTML = $('#tpl-users').innerHTML;
  const users = getUsers();
  $('#usersList').innerHTML = users.map(u=>`
    <div class="card">
      <div class="card-body d-flex align-items-center justify-content-between">
        <div class="d-flex align-items-center gap-3">
          <div class="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center" style="width:40px;height:40px;">${u.name[0]?.toUpperCase()||'U'}</div>
          <div>
            <div class="fw-semibold">${u.name}</div>
            <div class="small text-secondary">${u.email}</div>
          </div>
        </div>
        <span class="badge text-bg-light">${u.role}</span>
      </div>
    </div>`).join('');
}

// Components
function cardHTML(p){
  return `
  <div class="col-12 col-sm-6 col-md-4 col-lg-3">
    <div class="card product-card h-100 position-relative">
      <span class="product-badge">AVAILABLE</span>
      <img src="${p.images[0]}" class="card-img-top" style="height:180px;object-fit:cover" alt="${p.title}">
      <div class="card-body d-flex flex-column">
        <h6 class="card-title">${p.title}</h6>
        <div class="mt-auto d-flex align-items-center justify-content-between">
          <div class="fw-bold">${fmt(p.price)} MAD</div>
          <div>
            <a class="btn btn-outline-primary btn-sm" href="#/product?id=${p.id}">View</a>
            <button class="btn btn-primary btn-sm" onclick="addToCart('${p.id}',1)">Add To Cart</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

// Actions
function addToCart(id, qty){
  const cart = getCart();
  const i = cart.findIndex(x=>x.id===id);
  if(i<0) cart.push({ id, qty }); else cart[i].qty += qty;
  setCart(cart);
}

function cryptoRandom(){
  try { return ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); }
  catch { return Math.random().toString(36).slice(2,10); }
}

// Payment UI + API integration
function openPaymentModal({ orderId, token, amount }){
  const modalEl = document.getElementById('paymentModal');
  if(!modalEl){ location.hash = '#/track?token=' + token; return; }
  const bsModal = new bootstrap.Modal(modalEl);
  const alertBox = document.getElementById('payAlert');
  const addressEl = document.getElementById('cryptoAddress');
  const txInput = document.getElementById('cryptoTx');
  alertBox.className = 'alert d-none';
  addressEl.textContent = '';
  txInput.value = '';

  // Generate address when switching to crypto tab
  modalEl.querySelector('button[data-bs-target="#tab-crypto"]').addEventListener('shown.bs.tab', async () => {
    const network = document.getElementById('cryptoNetwork').value;
    try{
      const res = await fetch(api('/api/pay-crypto'), { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ orderId, network })});
      const data = await res.json();
      if(res.ok){ addressEl.textContent = data.address; }
    }catch{}
  }, { once: true });

  document.getElementById('payConfirmBtn').onclick = async () => {
    const activeTab = modalEl.querySelector('.tab-pane.active')?.id;
    try{
      if(activeTab === 'tab-card'){
        const cardNumber = document.getElementById('cardNumber').value;
        const exp = document.getElementById('cardExp').value;
        const cvc = document.getElementById('cardCvc').value;
        const brand = cardNumber?.startsWith('5') ? 'mastercard' : 'visa';
        const res = await fetch(api('/api/pay-card'), { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ orderId, cardNumber, exp, cvc, brand }) });
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || 'Payment failed');
      }else{
        const network = document.getElementById('cryptoNetwork').value;
        const txHash = document.getElementById('cryptoTx').value;
        const res = await fetch(api('/api/pay-crypto'), { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ orderId, network, txHash }) });
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || 'Crypto payment failed');
      }
      alertBox.className = 'alert alert-success';
      alertBox.textContent = 'Payment successful. Redirecting to tracking...';
      setTimeout(() => { bsModal.hide(); location.hash = '#/track?token=' + token; }, 1000);
    }catch(err){
      alertBox.className = 'alert alert-danger';
      alertBox.textContent = err.message;
    }
  };

  bsModal.show();
}

// Auth UI and API
function setupAuthUI(){
  const authBtn = document.getElementById('authBtn');
  if(!authBtn) return;
  const modalEl = document.getElementById('authModal');
  const bsModal = new bootstrap.Modal(modalEl);
  const nameEl = document.getElementById('authName');
  const emailEl = document.getElementById('authEmail');
  const passEl = document.getElementById('authPassword');
  const alertEl = document.getElementById('authAlert');
  const submitBtn = document.getElementById('authSubmit');
  const titleEl = document.getElementById('authTitle');
  const toggleText = document.getElementById('authToggleText');
  const toggleLink = document.getElementById('authToggle');

  // Load auth state
  const token = localStorage.getItem('auth_token');
  const userJson = localStorage.getItem('auth_user');
  if(token && userJson){
    const user = JSON.parse(userJson);
    authBtn.innerHTML = `<i class="bi bi-person-circle"></i> ${user.name}`;
    authBtn.onclick = (e)=>{ e.preventDefault(); if(confirm('Logout?')){ localStorage.removeItem('auth_token'); localStorage.removeItem('auth_user'); location.reload(); } };
    return;
  }

  // Default to login mode
  let mode = 'login';
  function setMode(m){
    mode = m; alertEl.className = 'alert d-none';
    if(mode==='login'){
      titleEl.textContent = 'Login'; submitBtn.textContent = 'Login';
      nameEl.parentElement.style.display = 'none';
      toggleText.innerHTML = `Don't have an account? <a href="#" id="authToggle">Sign up</a>`;
    }else{
      titleEl.textContent = 'Sign up'; submitBtn.textContent = 'Create account';
      nameEl.parentElement.style.display = '';
      toggleText.innerHTML = `Have an account? <a href="#" id="authToggle">Login</a>`;
    }
    // rebind toggle
    toggleText.querySelector('#authToggle').onclick = (e)=>{ e.preventDefault(); setMode(mode==='login'?'signup':'login'); };
  }
  setMode('login');

  authBtn.onclick = (e)=>{ e.preventDefault(); bsModal.show(); };
  submitBtn.onclick = async ()=>{
    alertEl.className = 'alert d-none';
    try{
      const payload = { email: emailEl.value.trim(), password: passEl.value };
      let url = '/api/auth/login';
      if(mode==='signup'){ payload.name = nameEl.value.trim(); url = '/api/auth/signup'; }
      const res = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      const data = await res.json();
      if(!res.ok) throw new Error(data.error || 'Auth failed');
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
      bsModal.hide(); location.reload();
    }catch(err){
      alertEl.className = 'alert alert-danger';
      alertEl.textContent = err.message;
    }
  };
}


