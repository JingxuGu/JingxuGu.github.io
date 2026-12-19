// 监听系统级主题偏好改变并智能自适应同步
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
    if (!localStorage.getItem('theme')) {
        const newTheme = event.matches ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        if (typeof updateThemeToggleButtons === 'function') {
            updateThemeToggleButtons();
        }
    }
});

// Media loads independently so page navigation can finish while downloads continue.
function initializeProjectMedia(root) {
    root.querySelectorAll('.project-image-container').forEach(container => {
        const media = container.querySelector('img, video');
        const status = container.querySelector('.media-status');
        const statusText = container.querySelector('.media-status-text');
        if (!media || !status || !statusText) return;

        const isVideo = media.tagName.toLowerCase() === 'video';
        // A native video poster is visible before loadeddata. Don't cover it with the spinner.
        if (!isVideo || !media.poster) {
            container.classList.add('is-loading');
            status.hidden = false;
        }
        container.setAttribute('aria-busy', 'true');
        const finish = failed => {
            container.classList.remove('is-loading');
            container.classList.toggle('is-error', failed);
            container.setAttribute('aria-busy', 'false');
            status.hidden = !failed;
            if (failed) statusText.textContent = `Unable to load ${isVideo ? 'video' : 'image'}.`;
        };

        media.addEventListener(isVideo ? 'loadeddata' : 'load', () => finish(false), {once: true});
        media.addEventListener('error', () => finish(true), {once: true});

        // Cached media may have completed before event listeners were attached.
        if (isVideo) {
            media.muted = true;
            if (media.error) finish(true);
            else if (media.readyState >= 2) finish(false);
        } else if (media.complete) {
            finish(media.naturalWidth === 0);
        }
    });
}

// Only pages containing TeX get a data-math-src attribute from the build.
let mathReady;
let typesetting = Promise.resolve();
function enhancePage() {
    const root = document.querySelector('#swup .main-body');
    if (!root) return;
    initializeProjectMedia(root);
    if (!root.dataset.mathSrc) return;

    if (!mathReady) {
        window.MathJax = {
            tex: { inlineMath: [['$', '$'], ['\\(', '\\)']] },
            startup: { typeset: false }
        };
        mathReady = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.async = true;
            script.src = root.dataset.mathSrc;
            script.onload = () => resolve(window.MathJax.startup.promise);
            script.onerror = reject;
            document.head.append(script);
        }).catch(error => {
            mathReady = null;
            throw error;
        });
    }
    // Swup can replace the page during the download. Never delay navigation.
    typesetting = Promise.all([typesetting, mathReady]).then(() => {
        if (root.isConnected) return window.MathJax.typesetPromise([root]);
    }).catch(error => console.warn('Math typesetting failed:', error));
}

// Update selection in the click event itself, before Swup's async lifecycle.
function initNavigationFeedback() {
    document.querySelectorAll('#sidebarNav .nav-link').forEach(link => {
        link.addEventListener('click', event => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            if (link.target === '_blank' || link.hasAttribute('download')) return;
            const url = new URL(link.href);
            if (url.origin !== window.location.origin) return;
            highlightActiveLink(url.pathname);
            handleScroll();
        });
    });
}

// 高亮侧栏对应的当前导航链接
function highlightActiveLink(currentPath = window.location.pathname) {
    const navLinks = document.querySelectorAll('#sidebarNav .nav-link');

    navLinks.forEach(link => {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
        const href = link.getAttribute('href');
        if (!href) return;

        // Treat directory URLs and their index.html files as the same page.
        const normalizePath = path => path.replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '');
        const cleanHref = normalizePath(href);
        const cleanPath = normalizePath(currentPath);

        if (cleanHref === cleanPath) {
            link.classList.add('active');
            link.setAttribute('aria-current', 'page');
        }
    });
}

// 初始化移动端菜单事件绑定 (侧栏仅在初次加载时绑定一次)
function initMobileMenu() {
    const sidebar = document.getElementById('sidebarNav');
    const menuToggle = document.getElementById('menuToggle');
    const overlay = document.getElementById('sidebarOverlay');

    if (menuToggle && sidebar && overlay) {
        const toggleMenu = () => {
            sidebar.classList.toggle('show');
            overlay.classList.toggle('show');
        };

        const closeMenu = () => {
            sidebar.classList.remove('show');
            overlay.classList.remove('show');
        };

        // 点击按钮切换菜单
        menuToggle.addEventListener('click', toggleMenu);

        // 点击外部遮罩关闭菜单
        overlay.addEventListener('click', closeMenu);

        // 点击导航项自动收起侧栏
        const navLinks = document.querySelectorAll('#sidebarNav .nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', closeMenu);
        });
    }
}

// 更新主题切换按钮 UI 文字和状态
function updateThemeToggleButtons() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const isDark = currentTheme === 'dark';

    // 更新 PC 端按钮文字
    const pcBtnText = document.querySelector('#themeToggleBtn .theme-toggle-text');
    if (pcBtnText) {
        pcBtnText.textContent = isDark ? 'DARK MODE' : 'LIGHT MODE';
    }
}

// 绑定 PC 端与移动端主题切换按钮的点击事件
function setupThemeToggleListeners() {
    const pcBtn = document.getElementById('themeToggleBtn');
    const mobileBtn = document.getElementById('themeToggleBtnMobile');

    const toggleTheme = () => {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';

        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeToggleButtons();
    };

    if (pcBtn) pcBtn.addEventListener('click', toggleTheme);
    if (mobileBtn) mobileBtn.addEventListener('click', toggleTheme);

    // 初始化按钮文字与状态
    updateThemeToggleButtons();
}

// 初始化移动端小标题与滚动监听
function initMobileHeaderTitle() {
    const actions = document.querySelector('.mobile-header-actions');
    if (actions && !document.getElementById('mobileSectionTitle')) {
        const titleSpan = document.createElement('span');
        titleSpan.id = 'mobileSectionTitle';
        titleSpan.className = 'mobile-section-title';
        actions.appendChild(titleSpan);
    }
}

// 处理滚动事件，动态控制小标题显隐和文字
function handleScroll() {
    const mobileHeader = document.querySelector('.mobile-header');
    const titleSpan = document.getElementById('mobileSectionTitle');

    // 始终保持小标题的文字内容与侧边栏激活的导航项绝对一致（即便在未滚动时也准备就绪）
    if (titleSpan) {
        const activeLink = document.querySelector('#sidebarNav .nav-link.active');
        if (activeLink) {
            titleSpan.textContent = activeLink.textContent.trim();
        }
    }

    if (mobileHeader) {
        if (window.scrollY > 40) { // 滚动超过 40px 时显示小标题
            mobileHeader.classList.add('scrolled');
        } else {
            mobileHeader.classList.remove('scrolled');
        }
    }
}

// 页面初次载入
window.addEventListener('DOMContentLoaded', () => {
    enhancePage();
    highlightActiveLink();

    // 初始化移动端顶部小标题
    initMobileHeaderTitle();

    // 绑定移动端抽屉事件
    initMobileMenu();
    initNavigationFeedback();

    // 绑定主题切换事件
    setupThemeToggleListeners();

    // 绑定滚动监听
    window.addEventListener('scroll', handleScroll);
    handleScroll(); // 初始化滚动状态

    // 初始化 Swup 局部路由刷新
    try {
        const swup = new Swup({animationSelector: '#swup', timeout: 8000});
        let renderedPath = window.location.pathname;

        swup.hooks.on('visit:start', visit => {
            highlightActiveLink(new URL(visit.to.url, window.location.href).pathname);
            handleScroll();
            document.getElementById('swup')?.setAttribute('aria-busy', 'true');
        });
        swup.hooks.before('content:replace', () => {
            const current = document.querySelector('#swup [data-math-src]');
            if (current) window.MathJax?.typesetClear?.([current]);
        });
        swup.hooks.on('content:replace', () => {
            highlightActiveLink();
            enhancePage();
            renderedPath = window.location.pathname;
            handleScroll();
        });
        swup.hooks.on('visit:end', () => {
            document.getElementById('swup')?.removeAttribute('aria-busy');
        });
        const restoreNavigation = () => {
            highlightActiveLink(renderedPath);
            document.getElementById('swup')?.removeAttribute('aria-busy');
            handleScroll();
        };
        swup.hooks.on('visit:fail', restoreNavigation);
        swup.hooks.on('visit:abort', restoreNavigation);
    } catch (e) {
        console.error('Swup initialization skipped or failed:', e);
    }
});
