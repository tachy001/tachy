import { THEMES } from '../config.js';
import { exportConfigJson, importConfigJson } from './serializer.js';

export class UIController {
    constructor({ state, photoManager, sceneManager, gestureController, onSwitchTheme }) {
        this.state = state;
        this.photoManager = photoManager;
        this.sceneManager = sceneManager;
        this.gestureController = gestureController;
        this.onSwitchTheme = onSwitchTheme;

        this.toastTimer = null;
        this.letterTyper = null;
        this.letterStartTimer = null;
        this.isTyping = false;

        this.el = {
            uiLayer: document.getElementById('ui-layer'),
            mainTitle: document.getElementById('main-title'),
            gestureBadge: document.getElementById('gesture-badge'),
            toast: document.getElementById('toast'),
            audio: document.getElementById('bg-music'),
            fileInput: document.getElementById('file-input'),
            musicInput: document.getElementById('music-input'),
            importInput: document.getElementById('import-input'),
            btnAddPhoto: document.getElementById('btn-add-photo'),
            btnClearPhotos: document.getElementById('btn-clear-photos'),
            btnBgMusic: document.getElementById('btn-bg-music'),
            btnMusicToggle: document.getElementById('btn-music-toggle'),
            btnEditLetter: document.getElementById('btn-edit-letter'),
            btnViewLetter: document.getElementById('btn-view-letter'),
            btnSetTitle: document.getElementById('btn-set-title'),
            btnSwitchTheme: document.getElementById('btn-switch-theme'),
            btnToggleMode: document.getElementById('btn-toggle-mode'),
            btnToggleGesture: document.getElementById('btn-toggle-gesture'),
            btnImport: document.getElementById('btn-import'),
            btnExport: document.getElementById('btn-export'),
            btnFullscreen: document.getElementById('btn-fullscreen'),
            btnHideUI: document.getElementById('btn-hide-ui'),
            titleModal: document.getElementById('title-editor-modal'),
            titleInput: document.getElementById('title-text-input'),
            btnSaveTitle: document.getElementById('btn-save-title'),
            btnCancelTitle: document.getElementById('btn-cancel-title'),
            letterModal: document.getElementById('letter-editor-modal'),
            letterInput: document.getElementById('letter-text-input'),
            btnPreviewLetter: document.getElementById('btn-preview-letter'),
            btnSaveLetter: document.getElementById('btn-save-letter'),
            btnCancelLetter: document.getElementById('btn-cancel-letter'),
            letterOverlay: document.getElementById('letter-overlay'),
            letterPaper: document.querySelector('.letter-paper'),
            letterDisplay: document.getElementById('letter-content-display'),
            btnCloseLetter: document.getElementById('btn-close-letter-mode'),
        };

        this._bindEvents();
        this.syncControls();
    }

    showToast(message) {
        const toast = this.el.toast;
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('show');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
    }

    syncControls() {
        const theme = THEMES[this.state.currentThemeIndex] || THEMES[0];
        this.el.btnSwitchTheme.textContent = `主题: ${theme.name}`;
        this.el.btnToggleMode.textContent = this.state.mode === 'SCATTER' ? '形态: 星云' : '形态: 圣诞树';
        this.el.btnToggleGesture.textContent = this.state.gestureEnabled ? '手势: 开' : '手势: 关';
        this.el.btnClearPhotos.hidden = this.photoManager.count === 0;
        this.el.btnViewLetter.hidden = this.state.letterContent.trim() === '';
        this.el.btnMusicToggle.hidden = !this.state.musicData;
    }

    updateGestureBadge(enabled, detected) {
        if (!enabled) {
            this.el.gestureBadge.hidden = true;
        } else {
            this.el.gestureBadge.hidden = false;
            this.el.gestureBadge.textContent = detected ? '已检测到手势' : '手势已开启';
        }
        this.syncControls();
    }

    applyThemeUI(theme) {
        document.body.setAttribute('data-theme', String(theme.id));
        this.el.mainTitle.style.backgroundImage = theme.titleGradient;
        this.el.mainTitle.style.filter = theme.titleGlow;
        this.syncControls();
    }

    toggleTreeScatterMode() {
        if (this.state.mode === 'SCATTER') {
            this.state.setMode('TREE');
            this.showToast('形态：圣诞树');
        } else {
            this.state.setMode('SCATTER');
            this.showToast('形态：星云散开');
        }
        this.syncControls();
    }

    enterLetterMode() {
        if (this.state.mode === 'LETTER') return;
        this.state.setMode('LETTER');

        const { letterOverlay, letterPaper, letterDisplay } = this.el;
        letterOverlay.hidden = false;
        requestAnimationFrame(() => {
            letterOverlay.classList.add('is-open');
            letterPaper.style.transform = 'translateY(0)';
        });

        letterDisplay.textContent = '';
        letterDisplay.classList.remove('cursor');
        this.isTyping = true;

        let i = 0;
        const typeWriter = () => {
            if (this.state.mode !== 'LETTER' || !this.isTyping) return;
            if (i < this.state.letterContent.length) {
                letterDisplay.textContent += this.state.letterContent.charAt(i++);
                letterDisplay.scrollTop = letterDisplay.scrollHeight;
                this.letterTyper = setTimeout(typeWriter, 95);
            } else {
                this.isTyping = false;
                letterDisplay.classList.remove('cursor');
            }
        };

        this.letterStartTimer = setTimeout(() => {
            if (this.state.mode === 'LETTER' && this.isTyping) {
                letterDisplay.classList.add('cursor');
                typeWriter();
            }
        }, 1200);
    }

    exitLetterMode() {
        if (this.state.mode !== 'LETTER') return;
        this.state.setMode('TREE');
        this.isTyping = false;
        clearTimeout(this.letterTyper);
        clearTimeout(this.letterStartTimer);

        const { letterOverlay, letterPaper } = this.el;
        letterOverlay.classList.remove('is-open');
        letterPaper.style.transform = 'translateY(20px)';
        setTimeout(() => {
            if (this.state.mode !== 'LETTER') letterOverlay.hidden = true;
        }, 500);
    }

    async handleDroppedFiles(fileList) {
        const files = Array.from(fileList);
        const images = files.filter(f => f.type.startsWith('image/'));
        const audios = files.filter(f => f.type.startsWith('audio/'));
        const jsons = files.filter(f => f.name.endsWith('.json'));

        if (images.length) {
            await this._addPhotoFiles(images);
        }
        if (audios.length) {
            this._loadAudioFile(audios[0]);
        }
        if (jsons.length) {
            const text = await jsons[0].text();
            await this._importJsonText(text);
        }
    }

    async _addPhotoFiles(files) {
        for (const file of files) {
            await this.photoManager.addFromFile(file);
        }
        this.syncControls();
        this.showToast(`已添加 ${files.length} 张照片`);
    }

    _loadAudioFile(file) {
        const reader = new FileReader();
        reader.onload = evt => this._applyMusicData(evt.target.result, true);
        reader.readAsDataURL(file);
    }

    _applyMusicData(dataUrl, notify = false) {
        this.state.musicData = dataUrl;
        this.el.audio.src = dataUrl;
        this.el.audio.currentTime = 0;
        this.el.audio.play().catch(console.warn);
        this.el.btnMusicToggle.textContent = '暂停音乐';
        this.syncControls();
        if (notify) this.showToast('背景音乐已加载');
    }

    async _importJsonText(text) {
        try {
            await importConfigJson(text, {
                state: this.state,
                photoManager: this.photoManager,
                onApplyTitle: title => {
                    this.el.mainTitle.innerText = title;
                },
                onApplyMusic: dataUrl => this._applyMusicData(dataUrl, false),
                onSwitchTheme: (idx, notify) => this.onSwitchTheme(idx, notify),
            });
            this.syncControls();
            this.showToast('配置导入成功');
        } catch (err) {
            console.error('Import failed:', err);
            this.showToast('文件格式错误，无法导入');
        }
    }

    _bindEvents() {
        const resize = () => this.sceneManager.resize();
        window.addEventListener('resize', resize);

        // Photos
        this.el.btnAddPhoto.onclick = e => {
            e.stopPropagation();
            this.el.fileInput.click();
        };
        this.el.fileInput.onchange = async e => {
            if (!e.target.files?.length) return;
            await this._addPhotoFiles(Array.from(e.target.files));
            e.target.value = '';
        };
        this.el.btnClearPhotos.onclick = e => {
            e.stopPropagation();
            this.photoManager.clear();
            this.syncControls();
            this.showToast('已清空所有照片');
        };

        // Music
        this.el.btnBgMusic.onclick = e => {
            e.stopPropagation();
            this.el.musicInput.click();
        };
        this.el.musicInput.onchange = e => {
            const file = e.target.files?.[0];
            if (!file) return;
            this._loadAudioFile(file);
            e.target.value = '';
        };
        this.el.btnMusicToggle.onclick = e => {
            e.stopPropagation();
            if (this.el.audio.paused) {
                this.el.audio.play().catch(console.warn);
                this.el.btnMusicToggle.textContent = '暂停音乐';
            } else {
                this.el.audio.pause();
                this.el.btnMusicToggle.textContent = '播放音乐';
            }
        };

        // Title modal
        this.el.btnSetTitle.onclick = e => {
            e.stopPropagation();
            this.el.titleInput.value = this.el.mainTitle.innerText;
            this.el.titleModal.hidden = false;
            this.el.titleInput.focus();
        };
        this.el.btnCancelTitle.onclick = e => {
            e.stopPropagation();
            this.el.titleModal.hidden = true;
        };
        this.el.btnSaveTitle.onclick = e => {
            e.stopPropagation();
            this.el.mainTitle.innerText = this.el.titleInput.value.trim();
            this.el.titleModal.hidden = true;
            this.showToast('标题已更新');
        };
        this.el.titleInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') this.el.btnSaveTitle.click();
            else if (e.key === 'Escape') this.el.titleModal.hidden = true;
        });

        // Letter modal & overlay
        this.el.btnEditLetter.onclick = e => {
            e.stopPropagation();
            this.el.letterInput.value = this.state.letterContent;
            this.el.letterModal.hidden = false;
            this.el.letterInput.focus();
        };
        this.el.btnPreviewLetter.onclick = e => {
            e.stopPropagation();
            const content = this.el.letterInput.value.trim();
            if (!content) {
                this.showToast('请先输入书信内容');
                return;
            }
            this.state.letterContent = content;
            this.el.letterModal.hidden = true;
            this.syncControls();
            this.enterLetterMode();
        };
        this.el.btnCancelLetter.onclick = e => {
            e.stopPropagation();
            this.el.letterModal.hidden = true;
        };
        this.el.btnSaveLetter.onclick = e => {
            e.stopPropagation();
            this.state.letterContent = this.el.letterInput.value.trim();
            this.el.letterModal.hidden = true;
            this.syncControls();
            this.showToast(this.state.letterContent ? '书信已保存' : '书信已清空');
        };
        this.el.btnViewLetter.onclick = e => {
            e.stopPropagation();
            this.enterLetterMode();
        };
        this.el.btnCloseLetter.onclick = e => {
            e.stopPropagation();
            this.exitLetterMode();
        };
        this.el.letterPaper.onclick = () => {
            if (!this.isTyping) return;
            this.isTyping = false;
            clearTimeout(this.letterTyper);
            clearTimeout(this.letterStartTimer);
            this.el.letterDisplay.textContent = this.state.letterContent;
            this.el.letterDisplay.classList.remove('cursor');
        };

        // Theme, Mode, Gesture
        this.el.btnSwitchTheme.onclick = e => {
            e.stopPropagation();
            this.onSwitchTheme((this.state.currentThemeIndex + 1) % THEMES.length, true);
        };
        this.el.btnToggleMode.onclick = e => {
            e.stopPropagation();
            this.toggleTreeScatterMode();
        };
        this.el.btnToggleGesture.onclick = async e => {
            e.stopPropagation();
            try {
                const enabled = await this.gestureController.toggle();
                this.showToast(enabled ? '摄像头手势已开启' : '摄像头手势已关闭');
            } catch (err) {
                this.showToast(err.message || '无法开启摄像头');
            }
        };

        // Import / Export
        this.el.btnExport.onclick = e => {
            e.stopPropagation();
            exportConfigJson({
                state: this.state,
                photoManager: this.photoManager,
                titleText: this.el.mainTitle.innerText,
            });
            this.showToast('配置已导出为 tree.json');
        };
        this.el.btnImport.onclick = e => {
            e.stopPropagation();
            this.el.importInput.click();
        };
        this.el.importInput.onchange = async e => {
            const file = e.target.files?.[0];
            if (!file) return;
            await this._importJsonText(await file.text());
            e.target.value = '';
        };

        // Fullscreen
        this.el.btnFullscreen.onclick = e => {
            e.stopPropagation();
            document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen();
        };
        document.addEventListener('fullscreenchange', () => {
            const isFs = Boolean(document.fullscreenElement);
            document.body.classList.toggle('is-fullscreen', isFs);
            this.el.btnFullscreen.textContent = isFs ? '退出全屏' : '全屏展示';
            resize();
            setTimeout(resize, 150);
        });

        // Hide / Show UI
        const setUIHidden = hide => {
            this.state.uiHidden = hide;
            this.el.uiLayer.classList.toggle('ui-hidden', hide);
        };
        this.el.btnHideUI.onclick = e => {
            e.stopPropagation();
            setUIHidden(true);
        };
        document.addEventListener('click', () => {
            if (this.state.uiHidden) setUIHidden(false);
        });

        // Keyboard shortcuts
        window.addEventListener('keydown', e => {
            if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
            if (e.key === 'h' || e.key === 'H') {
                setUIHidden(!this.state.uiHidden);
            } else if (e.key === 'g' || e.key === 'G') {
                this.state.isGestureSwitchEnabled = !this.state.isGestureSwitchEnabled;
                this.showToast(this.state.isGestureSwitchEnabled ? '手势切色已开启' : '手势切色已关闭');
            } else if (e.key === ' ') {
                e.preventDefault();
                if (this.state.mode !== 'LETTER') this.toggleTreeScatterMode();
            } else if (e.key === 'Escape') {
                if (!this.el.titleModal.hidden) this.el.titleModal.hidden = true;
                else if (!this.el.letterModal.hidden) this.el.letterModal.hidden = true;
                else if (this.state.mode === 'LETTER') this.exitLetterMode();
                else if (this.state.mode === 'FOCUS') this.state.setMode('TREE');
            } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && this.state.mode === 'FOCUS') {
                if (!this.photoManager.count) return;
                const step = e.key === 'ArrowRight' ? 1 : -1;
                this.state.currentPhotoIndex =
                    (this.state.currentPhotoIndex + step + this.photoManager.count) % this.photoManager.count;
                this.state.focusTarget = this.photoManager.getEntryAt(this.state.currentPhotoIndex).group;
            }
        });
    }
}
