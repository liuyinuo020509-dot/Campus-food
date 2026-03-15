/* Campus Food Map - main.js
   - DOMContentLoaded
   - 示例数据数组 + 小型“数据库”（localStorage）
   - 动态渲染餐厅卡片
   - 搜索/筛选/排序
   - 点击餐厅展示详情（弹窗）
   - 登录 / 注册 + 发表评论
   - 地图 API（Leaflet + OpenStreetMap）
*/

document.addEventListener("DOMContentLoaded", function () {
  console.log("Campus Food Map Loaded");
  Storage.load();
  App.init();
});

const App = {
  state: {
    campusId: "u1",
    query: "",
    cuisine: "all",
    priceRange: "all",
    sort: "rating-desc",
    selectedRestaurantId: null,
    currentUserId: null,
  },

  init() {
    this.cacheEls();
    this.bindEvents();
    this.bootstrap();
    this.render();
  },

  cacheEls() {
    this.els = {
      campusSelect: document.getElementById("campusSelect"),
      cuisineSelect: document.getElementById("cuisineSelect"),
      priceSelect: document.getElementById("priceSelect"),
      sortSelect: document.getElementById("sortSelect"),
      searchInput: document.getElementById("searchInput"),
      btnClear: document.getElementById("btnClear"),
      btnReset: document.getElementById("btnReset"),
      btnRandom: document.getElementById("btnRandom"),
      cardsGrid: document.getElementById("cardsGrid"),
      emptyState: document.getElementById("emptyState"),
      activeCampusPill: document.getElementById("activeCampusPill"),
      resultCountPill: document.getElementById("resultCountPill"),
      recommendWrap: document.getElementById("recommendWrap"),
      detailModal: document.getElementById("detailModal"),
      modalBody: document.getElementById("modalBody"),
      mapCampusNode: document.getElementById("mapCampusNode"),
      // auth
      authTabs: document.querySelectorAll(".auth-tab-btn"),
      loginForm: document.getElementById("loginForm"),
      registerForm: document.getElementById("registerForm"),
      authStatus: document.getElementById("authStatus"),
      currentUserLabel: document.getElementById("currentUserLabel"),
      btnLogout: document.getElementById("btnLogout"),
    };
  },

  bindEvents() {
    this.els.campusSelect.addEventListener("change", (e) => {
      this.state.campusId = e.target.value;
      this.state.selectedRestaurantId = null;
      this.render();
    });

    this.els.cuisineSelect.addEventListener("change", (e) => {
      this.state.cuisine = e.target.value;
      this.render();
    });

    this.els.priceSelect.addEventListener("change", (e) => {
      this.state.priceRange = e.target.value;
      this.render();
    });

    this.els.sortSelect.addEventListener("change", (e) => {
      this.state.sort = e.target.value;
      this.render();
    });

    this.els.searchInput.addEventListener("input", (e) => {
      this.state.query = e.target.value.trim();
      this.render();
    });

    this.els.btnClear.addEventListener("click", () => {
      this.state.query = "";
      this.els.searchInput.value = "";
      this.render();
      this.els.searchInput.focus();
    });

    this.els.btnReset.addEventListener("click", () => {
      this.resetFilters();
      this.render();
    });

    this.els.btnRandom.addEventListener("click", () => {
      const list = this.getViewRestaurants();
      if (!list.length) return;
      const pick = list[Math.floor(Math.random() * list.length)];
      this.openDetail(pick.id);
    });

    // Auth tab 切换
    this.els.authTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.authTab;
        this.els.authTabs.forEach((b) => b.classList.remove("auth-tab-btn--active"));
        btn.classList.add("auth-tab-btn--active");

        const isLogin = tab === "login";
        this.els.loginForm.classList.toggle("auth-form--hidden", !isLogin);
        this.els.registerForm.classList.toggle("auth-form--hidden", isLogin);
      });
    });

    // 登录
    this.els.loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.target;
      const email = form.email.value.trim();
      const password = form.password.value.trim();
      const user = Storage.findUserByEmail(email);
      if (!user || user.password !== password) {
        this.showAuthStatus("邮箱或密码不正确", false);
        return;
      }
      this.state.currentUserId = user.id;
      Storage.setLastUserId(user.id);
      this.showAuthStatus(`欢迎回来，${user.nickname}`, true);
      this.renderAuthState();
      if (this.state.selectedRestaurantId) {
        this.openDetail(this.state.selectedRestaurantId);
      }
    });

    // 注册
    this.els.registerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.target;
      const nickname = form.nickname.value.trim();
      const email = form.email.value.trim();
      const password = form.password.value.trim();
      if (Storage.findUserByEmail(email)) {
        this.showAuthStatus("该邮箱已注册，请直接登录。", false);
        return;
      }
      const user = Storage.createUser({ nickname, email, password });
      this.state.currentUserId = user.id;
      Storage.setLastUserId(user.id);
      this.showAuthStatus(`注册成功，已为你登录：${user.nickname}`, true);
      this.renderAuthState();
      this.els.loginForm.email.value = email;
      this.els.loginForm.password.value = password;
    });

    // 退出
    this.els.btnLogout.addEventListener("click", () => {
      this.state.currentUserId = null;
      Storage.setLastUserId(null);
      this.showAuthStatus("已退出登录。", true);
      this.renderAuthState();
    });

    // Event delegation for cards
    this.els.cardsGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-restaurant-id]");
      if (!card) return;
      const id = card.getAttribute("data-restaurant-id");
      this.openDetail(id);
    });

    // Modal close
    this.els.detailModal.addEventListener("click", (e) => {
      const shouldClose = e.target?.dataset?.close === "true";
      if (shouldClose) this.closeDetail();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeDetail();
    });
  },

  bootstrap() {
    // 校区下拉
    this.els.campusSelect.innerHTML = Data.campuses
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join("");
    this.els.campusSelect.value = this.state.campusId;

    // 菜系下拉（根据全部餐厅聚合）
    const cuisines = uniq(Data.restaurants.map((r) => r.cuisine)).sort((a, b) =>
      a.localeCompare(b, "zh-CN")
    );
    this.els.cuisineSelect.innerHTML = [
      `<option value="all">全部</option>`,
      ...cuisines.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`),
    ].join("");
    this.els.cuisineSelect.value = this.state.cuisine;

    this.els.priceSelect.value = this.state.priceRange;
    this.els.sortSelect.value = this.state.sort;

    // 恢复上次登录
    const lastUser = Storage.getLastUser();
    if (lastUser) {
      this.state.currentUserId = lastUser.id;
    }
    this.renderAuthState();

    // 地图
    this.initMap();
  },

  resetFilters() {
    this.state.query = "";
    this.state.cuisine = "all";
    this.state.priceRange = "all";
    this.state.sort = "rating-desc";

    this.els.searchInput.value = "";
    this.els.cuisineSelect.value = "all";
    this.els.priceSelect.value = "all";
    this.els.sortSelect.value = "rating-desc";
  },

  render() {
    const campus = Data.campuses.find((c) => c.id === this.state.campusId) || Data.campuses[0];
    this.els.activeCampusPill.textContent = `当前校区：${campus.name}`;
    this.els.mapCampusNode.querySelector(".node-label").textContent = campus.short;

    const list = this.getViewRestaurants();
    this.els.resultCountPill.textContent = `共 ${list.length} 家`;

    this.renderCards(list, campus);
    this.renderRecommendations(list, campus);
    this.updateMapMarkers(list, campus);
  },

  getViewRestaurants() {
    const campusId = this.state.campusId;
    const query = this.state.query.toLowerCase();
    const cuisine = this.state.cuisine;
    const priceRange = this.state.priceRange;
    const sort = this.state.sort;

    let list = Data.restaurants.filter((r) => r.campusId === campusId);

    // 搜索（餐厅名/菜系/推荐菜/地址）
    if (query) {
      list = list.filter((r) => {
        const hay = [
          r.name,
          r.cuisine,
          r.address,
          ...(r.recommendedDishes || []),
          ...(r.tags || []),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(query);
      });
    }

    // 菜系筛选
    if (cuisine !== "all") {
      list = list.filter((r) => r.cuisine === cuisine);
    }

    // 价格筛选
    if (priceRange !== "all") {
      const [min, max] = priceRange.split("-").map(Number);
      list = list.filter((r) => r.avgPrice >= min && r.avgPrice <= max);
    }

    // 排序
    list = list.slice();
    if (sort === "rating-desc") {
      list.sort((a, b) => b.rating - a.rating || a.distanceKm - b.distanceKm);
    } else if (sort === "distance-asc") {
      list.sort((a, b) => a.distanceKm - b.distanceKm || b.rating - a.rating);
    } else if (sort === "price-asc") {
      list.sort((a, b) => a.avgPrice - b.avgPrice || b.rating - a.rating);
    }

    return list;
  },

  renderCards(list, campus) {
    if (!list.length) {
      this.els.cardsGrid.innerHTML = "";
      this.els.emptyState.hidden = false;
      return;
    }
    this.els.emptyState.hidden = true;

    this.els.cardsGrid.innerHTML = list
      .map((r) => {
        const ratingText = r.rating.toFixed(1);
        const distanceText = `${r.distanceKm.toFixed(1)} km`;
        const priceText = `¥${r.avgPrice}`;
        const subtitle = r.tags?.slice(0, 2)?.join(" · ") || "学生常去 · 性价比";

        return `
          <article class="card" role="button" tabindex="0" data-restaurant-id="${escapeHtml(
            r.id
          )}" aria-label="查看 ${escapeHtml(r.name)} 详情">
            <div class="card-top">
              <div>
                <div class="card-title">${escapeHtml(r.name)}</div>
                <div class="card-desc">${escapeHtml(subtitle)}</div>
              </div>
              <div class="badge" title="评分">${ratingText} ★</div>
            </div>
            <div class="card-meta" aria-label="餐厅信息">
              <span class="chip chip-blue">${escapeHtml(r.cuisine)}</span>
              <span class="chip chip-accent">${priceText}/人</span>
              <span class="chip">距 ${escapeHtml(campus.short)} ${distanceText}</span>
            </div>
            <div class="card-footer">
              <span class="muted">推荐：${escapeHtml((r.recommendedDishes || ["—"])[0])}</span>
              <span class="muted">点击查看 →</span>
            </div>
          </article>
        `;
      })
      .join("");

    // 支持键盘 Enter 打开详情（无障碍）
    [...this.els.cardsGrid.querySelectorAll(".card")].forEach((card) => {
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.openDetail(card.getAttribute("data-restaurant-id"));
      });
    });
  },

  renderRecommendations(list, campus) {
    // 推荐：评分高、距离近、人均低的综合（简单启发式）
    const ranked = list
      .map((r) => {
        const score = r.rating * 2 - r.distanceKm * 0.7 - r.avgPrice * 0.02;
        return { r, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x, idx) => ({ ...x, idx }));

    if (!ranked.length) {
      this.els.recommendWrap.innerHTML = `<div class="recommend-item">当前筛选条件下暂无推荐。</div>`;
      return;
    }

    const labels = ["稳妥之选", "高分口碑", "平价满足"];

    this.els.recommendWrap.innerHTML = ranked
      .map(({ r, idx }) => {
        return `
          <div class="recommend-item" data-restaurant-id="${escapeHtml(r.id)}" role="button" tabindex="0">
            <div class="recommend-top">
              <div class="recommend-name">${escapeHtml(r.name)}</div>
              <div class="badge">${labels[idx] || "推荐"}</div>
            </div>
            <div class="muted">菜系：${escapeHtml(r.cuisine)} · 评分：${r.rating.toFixed(
          1
        )} · 人均：¥${r.avgPrice}</div>
            <div class="muted">距离 ${escapeHtml(campus.short)}：${r.distanceKm.toFixed(
          1
        )} km · 推荐菜：${escapeHtml((r.recommendedDishes || ["—"])[0])}</div>
          </div>
        `;
      })
      .join("");

    // 点击推荐也可打开详情
    [...this.els.recommendWrap.querySelectorAll("[data-restaurant-id]")].forEach((el) => {
      el.addEventListener("click", () => this.openDetail(el.getAttribute("data-restaurant-id")));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.openDetail(el.getAttribute("data-restaurant-id"));
      });
    });
  },

  openDetail(id) {
    const r = Data.restaurants.find((x) => x.id === id);
    if (!r) return;

    this.state.selectedRestaurantId = id;
    const campus = Data.campuses.find((c) => c.id === r.campusId);

    this.els.modalBody.innerHTML = this.renderDetailHtml(r, campus);
    this.bindDetailForm(r);
    this.els.detailModal.classList.add("is-open");
    this.els.detailModal.setAttribute("aria-hidden", "false");
  },

  closeDetail() {
    this.els.detailModal.classList.remove("is-open");
    this.els.detailModal.setAttribute("aria-hidden", "true");
    this.state.selectedRestaurantId = null;
  },

  renderDetailHtml(r, campus) {
    const dishes = (r.recommendedDishes || []).map((d) => `<div class="chip">${escapeHtml(d)}</div>`).join("");
    const reviewsAll = Storage.getReviewsForRestaurant(r.id, r.studentReviews || []);
    const reviews = reviewsAll
      .map(
        (rv) => `
        <div class="quote">
          “${escapeHtml(rv.text)}”
          <small>— ${escapeHtml(rv.author)} · ${escapeHtml(rv.tag)}</small>
        </div>
      `
      )
      .join("");

    const photoInner = r.image
      ? `<img src="${escapeHtml(r.image)}" alt="${escapeHtml(
          r.name
        )}" style="width:100%;height:auto;display:block;" />`
      : `<div class="photo-note">图片占位 · 可替换为真实图片</div>`;

    return `
      <div>
        <div class="modal-title" id="modalTitle">${escapeHtml(r.name)}</div>
        <div class="muted">菜系：${escapeHtml(r.cuisine)} · 评分：${r.rating.toFixed(
      1
    )} ★ · 人均：¥${r.avgPrice} · 距 ${escapeHtml(campus?.short || "校区")} ${r.distanceKm.toFixed(
      1
    )} km</div>
      </div>

      <div class="detail-grid">
        <div class="detail-photo" aria-label="餐厅图片占位">
          ${photoInner}
        </div>
        <div class="detail-block">
          <h3>地址</h3>
          <div class="detail-list">
            <div>${escapeHtml(r.address)}</div>
            <div class="muted">（从 ${escapeHtml(campus?.name || "当前校区")} 出发约 ${estimateMinutes(
      r.distanceKm
    )} 分钟）</div>
          </div>
        </div>
      </div>

      <div class="detail-block">
        <h3>推荐菜</h3>
        <div class="card-meta">${dishes || `<div class="muted">暂无</div>`}</div>
      </div>

      <div class="detail-block">
        <h3>学生评价</h3>
        <div class="detail-list">
          ${reviews || `<div class="muted">暂无评价</div>`}
        </div>
      </div>

      <div class="detail-block">
        <h3>我也来评一句</h3>
        <div class="detail-list">
          <form id="commentForm">
            <div class="control">
              <label class="control-label" for="commentTag">标签（如：性价比 / 约会 / 夜宵）</label>
              <input id="commentTag" name="tag" class="control-input" />
            </div>
            <div class="control">
              <label class="control-label" for="commentText">评价内容</label>
              <textarea
                id="commentText"
                name="text"
                class="control-input"
                rows="3"
                placeholder="登录后即可发布评价，分享给下一位纠结吃什么的 TA～"
              ></textarea>
            </div>
            <div class="auth-actions">
              <button type="submit" class="btn btn-primary btn-small">发布评价</button>
              <span id="commentHint" class="auth-current"></span>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  bindDetailForm(r) {
    const form = document.getElementById("commentForm");
    const hint = document.getElementById("commentHint");
    const user = Storage.getUserById(this.state.currentUserId);
    if (!form || !hint) return;

    if (!user) {
      hint.textContent = "当前未登录，填写内容会在登录后提交。";
    } else {
      hint.textContent = `以 ${user.nickname} 的身份发布评价。`;
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const current = Storage.getUserById(this.state.currentUserId);
      if (!current) {
        this.showAuthStatus("请先登录后再发表评论。", false);
        hint.textContent = "当前未登录，无法提交评价。";
        return;
      }
      const fd = new FormData(form);
      const text = String(fd.get("text") || "").trim();
      const tag = String(fd.get("tag") || "").trim() || "学生评价";
      if (!text) {
        hint.textContent = "请先填写评价内容。";
        return;
      }
      Storage.addReview({
        restaurantId: r.id,
        author: current.nickname,
        tag,
        text,
        userId: current.id,
      });
      form.reset();
      hint.textContent = "已发布！感谢你的分享～";
      this.openDetail(r.id);
    });
  },

  renderAuthState() {
    const user = Storage.getUserById(this.state.currentUserId);
    if (!user) {
      this.els.currentUserLabel.textContent = "未登录";
      this.els.btnLogout.disabled = true;
    } else {
      this.els.currentUserLabel.textContent = `已登录：${user.nickname}`;
      this.els.btnLogout.disabled = false;
    }
  },

  showAuthStatus(message, ok) {
    this.els.authStatus.textContent = message;
    this.els.authStatus.classList.toggle("auth-status--ok", !!ok);
    this.els.authStatus.classList.toggle("auth-status--error", !ok);
  },

  /* 地图 */
  initMap() {
    const root = document.getElementById("mapRoot");
    if (!root || typeof L === "undefined") {
      console.warn("Leaflet 未加载或 mapRoot 缺失，跳过地图初始化。");
      return;
    }
    const campus = Data.campuses[0];
    this.map = L.map(root, { zoomControl: true }).setView([campus.lat, campus.lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(this.map);
    this.mapMarkers = [];
    this.updateMapMarkers(this.getViewRestaurants(), campus);
  },

  updateMapMarkers(list, campus) {
    if (!this.map) return;
    if (this.mapMarkers) {
      this.mapMarkers.forEach((m) => this.map.removeLayer(m));
    }
    this.mapMarkers = [];

    // 以校区为中心
    if (campus.lat && campus.lng) {
      this.map.setView([campus.lat, campus.lng], 15);
    }

    list.forEach((r) => {
      if (!r.lat || !r.lng) return;
      const marker = L.marker([r.lat, r.lng]).addTo(this.map);
      marker.bindPopup(
        `<strong>${escapeHtml(r.name)}</strong><br/>${escapeHtml(
          r.cuisine
        )} · 评分 ${r.rating.toFixed(1)} · ¥${r.avgPrice}/人`
      );
      this.mapMarkers.push(marker);
    });
  },
};

/* ---------------------------
   示例数据（3-5 所大学联盟）
   --------------------------- */
const Data = {
  campuses: [
    { id: "u1", name: "A 大学（北校区）", short: "A北", lat: 39.98, lng: 116.33 },
    { id: "u2", name: "B 大学（南校区）", short: "B南", lat: 39.96, lng: 116.35 },
    { id: "u3", name: "C 大学（新校区）", short: "C新", lat: 39.94, lng: 116.31 },
    { id: "u4", name: "D 大学（东校区）", short: "D东", lat: 39.99, lng: 116.37 },
  ],
  restaurants: [
    // A 大学（北校区）
    {
      id: "r-001",
      campusId: "u1",
      name: "拉面馆",
      cuisine: "日式拉面",
      rating: 4.7,
      avgPrice: 29,
      distanceKm: 0.8,
      lat: 39.9808,
      lng: 116.331,
      image: "images/ramen.png",
      address: "北门步行街 12 号（奶茶店旁）",
      recommendedDishes: ["豚骨拉面", "溏心蛋", "炸鸡块"],
      studentReviews: [
        { author: "大二 · 小林", tag: "回购党", text: "汤头很稳，考试周的快乐就是这一碗。" },
        { author: "研一 · 阿哲", tag: "性价比", text: "加面不心疼，离学校也近。" },
      ],
      tags: ["浓汤", "加面友好", "晚间排队"],
    },
    {
      id: "r-002",
      campusId: "u1",
      name: "校门口麻辣香锅",
      cuisine: "川湘",
      rating: 4.5,
      avgPrice: 24,
      distanceKm: 0.5,
      lat: 39.9795,
      lng: 116.3335,
      image: "images/mala.png",
      address: "北门路口 2 楼（黄色招牌）",
      recommendedDishes: ["麻辣香锅", "干锅花菜", "冰粉"],
      studentReviews: [
        { author: "大三 · 七喜", tag: "下饭", text: "辣度可选，配米饭太顶了。" },
        { author: "大一 · 宁宁", tag: "社团聚餐", text: "人多点更划算，菜量足。" },
      ],
      tags: ["可选辣度", "配料多", "适合拼单"],
    },
    {
      id: "r-003",
      campusId: "u1",
      name: "北校区轻食小铺",
      cuisine: "轻食沙拉",
      rating: 4.3,
      avgPrice: 32,
      distanceKm: 1.2,
      lat: 39.9822,
      lng: 116.328,
      image: "images/salad.png",
      address: "图书馆后街 8 号",
      recommendedDishes: ["鸡胸沙拉碗", "酸奶水果杯"],
      studentReviews: [{ author: "大四 · 早八人", tag: "减脂", text: "食材新鲜，酱汁选择多。" }],
      tags: ["减脂", "清爽", "工作日午餐"],
    },

    // B 大学（南校区）
    {
      id: "r-101",
      campusId: "u2",
      name: "南门重庆小面",
      cuisine: "重庆小面",
      rating: 4.6,
      avgPrice: 16,
      distanceKm: 0.6,
      lat: 39.9595,
      lng: 116.349,
      address: "南门小吃街 5 号（红色雨棚）",
      recommendedDishes: ["豌杂小面", "酸辣粉"],
      studentReviews: [
        { author: "大二 · 叮当", tag: "早饭", text: "早上 8 点去基本不用等，太香了。" },
        { author: "大三 · 老王", tag: "平价", text: "人均 20 以内的救星，份量够。" },
      ],
      tags: ["平价", "出餐快", "加辣过瘾"],
    },
    {
      id: "r-102",
      campusId: "u2",
      name: "南校区烧鸟居酒屋",
      cuisine: "日式烧鸟",
      rating: 4.4,
      avgPrice: 68,
      distanceKm: 1.5,
      lat: 39.957,
      lng: 116.352,
      address: "南门商业街 3 楼（电梯口左转）",
      recommendedDishes: ["鸡皮串", "葱盐牛舌", "梅子酒"],
      studentReviews: [{ author: "研二 · 小北", tag: "约会", text: "氛围不错，周末记得预约。" }],
      tags: ["氛围", "适合小聚", "夜宵"],
    },
    {
      id: "r-103",
      campusId: "u2",
      name: "学生党烤肉拌饭",
      cuisine: "韩式",
      rating: 4.2,
      avgPrice: 26,
      distanceKm: 0.9,
      lat: 39.962,
      lng: 116.347,
      address: "南门路 18 号（便利店隔壁）",
      recommendedDishes: ["烤肉拌饭", "泡菜汤"],
      studentReviews: [{ author: "大一 · 霜霜", tag: "下课", text: "出餐快，打包也方便。" }],
      tags: ["出餐快", "饱腹", "可外带"],
    },

    // C 大学（新校区）
    {
      id: "r-201",
      campusId: "u3",
      name: "新校区家常小馆",
      cuisine: "家常菜",
      rating: 4.6,
      avgPrice: 28,
      distanceKm: 0.7,
      lat: 39.9405,
      lng: 116.309,
      address: "新校区西门 200 米（蓝色招牌）",
      recommendedDishes: ["鱼香肉丝", "番茄炒蛋", "紫菜蛋花汤"],
      studentReviews: [
        { author: "大二 · 阿米", tag: "稳", text: "不踩雷，想吃米饭就来这儿。" },
      ],
      tags: ["家常", "不踩雷", "适合日常"],
    },
    {
      id: "r-202",
      campusId: "u3",
      name: "新校区牛肉粉",
      cuisine: "粉面",
      rating: 4.5,
      avgPrice: 18,
      distanceKm: 1.0,
      lat: 39.942,
      lng: 116.312,
      address: "新校区体育馆对面",
      recommendedDishes: ["牛肉粉", "卤蛋", "酸豆角"],
      studentReviews: [
        { author: "大三 · 小许", tag: "早八", text: "清汤也好喝，胃舒服。" },
      ],
      tags: ["清汤", "平价", "早餐友好"],
    },
    {
      id: "r-203",
      campusId: "u3",
      name: "新校区甜品工坊",
      cuisine: "甜品饮品",
      rating: 4.4,
      avgPrice: 22,
      distanceKm: 1.6,
      lat: 39.938,
      lng: 116.305,
      address: "新校区商业街 1 楼（靠窗位）",
      recommendedDishes: ["芒果绵绵冰", "海盐奶盖茶"],
      studentReviews: [{ author: "大一 · 七喜", tag: "解暑", text: "拍照很出片，甜度可调。" }],
      tags: ["拍照", "甜度可选", "下午茶"],
    },

    // D 大学（东校区）
    {
      id: "r-301",
      campusId: "u4",
      name: "东校区饺子研究所",
      cuisine: "饺子馄饨",
      rating: 4.7,
      avgPrice: 20,
      distanceKm: 0.9,
      lat: 39.992,
      lng: 116.372,
      address: "东门小巷 7 号（手写菜单）",
      recommendedDishes: ["三鲜水饺", "红油抄手"],
      studentReviews: [
        { author: "研一 · 叮当", tag: "夜宵", text: "晚上九点还开着，救命。" },
        { author: "大四 · 老周", tag: "舒适", text: "热乎乎的很治愈，冬天必去。" },
      ],
      tags: ["热乎", "平价", "夜宵"],
    },
    {
      id: "r-302",
      campusId: "u4",
      name: "东门泰式小馆",
      cuisine: "东南亚",
      rating: 4.3,
      avgPrice: 55,
      distanceKm: 1.8,
      lat: 39.988,
      lng: 116.376,
      address: "东门商业街 2 楼（靠扶梯）",
      recommendedDishes: ["冬阴功汤", "菠萝炒饭"],
      studentReviews: [{ author: "大二 · 阿泽", tag: "换口味", text: "酸辣开胃，适合想换口味的时候。" }],
      tags: ["开胃", "聚餐", "酸辣"],
    },
    {
      id: "r-303",
      campusId: "u4",
      name: "东校区烤冷面摊",
      cuisine: "小吃",
      rating: 4.2,
      avgPrice: 12,
      distanceKm: 0.4,
      lat: 39.994,
      lng: 116.369,
      address: "东门公交站旁（晚间出摊）",
      recommendedDishes: ["烤冷面", "烤肠加蛋"],
      studentReviews: [{ author: "大一 · 小米", tag: "嘴馋", text: "下课路上来一份，满足。" }],
      tags: ["平价", "晚间出摊", "路边摊"],
    },
  ],
};

/* ---------------------------
   Utils
   --------------------------- */
function uniq(arr) {
  return [...new Set(arr)];
}

function estimateMinutes(distanceKm) {
  // 简单估算：步行约 4.5km/h
  const minutes = Math.max(3, Math.round((distanceKm / 4.5) * 60));
  return minutes;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* ---------------------------
   简单“数据库”实现（localStorage）
   --------------------------- */
const Storage = {
  KEY: "campus-food-map-db-v1",
  KEY_LAST_USER: "campus-food-map-last-user",
  data: {
    users: [],
    reviews: [],
  },

  load() {
    try {
      const raw = window.localStorage.getItem(this.KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          this.data = {
            users: Array.isArray(parsed.users) ? parsed.users : [],
            reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
          };
        }
      }
    } catch (e) {
      console.warn("读取本地数据库失败，将使用空数据。", e);
      this.data = { users: [], reviews: [] };
    }
  },

  save() {
    try {
      window.localStorage.setItem(this.KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn("保存本地数据库失败。", e);
    }
  },

  createUser({ nickname, email, password }) {
    const user = {
      id: "u-" + Date.now().toString(36),
      nickname,
      email,
      // 演示用途，不建议在真实项目中明文存储密码
      password,
    };
    this.data.users.push(user);
    this.save();
    return user;
  },

  findUserByEmail(email) {
    return this.data.users.find((u) => u.email === email) || null;
  },

  getUserById(id) {
    if (!id) return null;
    return this.data.users.find((u) => u.id === id) || null;
  },

  addReview({ restaurantId, userId, author, tag, text }) {
    const rv = {
      id: "rv-" + Date.now().toString(36),
      restaurantId,
      userId,
      author,
      tag,
      text,
      createdAt: Date.now(),
    };
    this.data.reviews.push(rv);
    this.save();
    return rv;
  },

  getReviewsForRestaurant(restaurantId, seedReviews) {
    const extra = this.data.reviews
      .filter((r) => r.restaurantId === restaurantId)
      .map((r) => ({
        author: r.author,
        tag: r.tag || "学生评价",
        text: r.text,
      }));
    return [...seedReviews, ...extra];
  },

  setLastUserId(id) {
    if (!id) {
      window.localStorage.removeItem(this.KEY_LAST_USER);
    } else {
      window.localStorage.setItem(this.KEY_LAST_USER, String(id));
    }
  },

  getLastUser() {
    try {
      const id = window.localStorage.getItem(this.KEY_LAST_USER);
      return this.getUserById(id);
    } catch {
      return null;
    }
  },
};


