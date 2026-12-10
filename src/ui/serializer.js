export function exportConfigJson({ state, photoManager, titleText }) {
    const payload = {
        version: 3,
        music: state.musicData,
        letter: state.letterContent,
        photos: photoManager.serialize(),
        theme: state.currentThemeIndex,
        title: titleText,
        isGestureSwitchEnabled: state.isGestureSwitchEnabled,
    };

    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tree.json';
    a.click();
    URL.revokeObjectURL(url);
}

export async function importConfigJson(jsonText, { state, photoManager, onApplyTitle, onApplyMusic, onSwitchTheme }) {
    const data = JSON.parse(jsonText);

    if (data.title !== undefined) {
        onApplyTitle(data.title);
    }
    if (data.isGestureSwitchEnabled !== undefined) {
        state.isGestureSwitchEnabled = Boolean(data.isGestureSwitchEnabled);
    }
    if (data.letter !== undefined) {
        state.letterContent = String(data.letter);
    }
    if (data.music) {
        onApplyMusic(data.music);
    }

    photoManager.clear();
    if (Array.isArray(data.photos)) {
        for (const item of data.photos) {
            const src = typeof item === 'string' ? item : item?.src;
            const name = typeof item === 'object' ? item?.name || '' : '';
            if (src) {
                await photoManager.addFromSrc(src, name);
            }
        }
    }

    if (data.theme !== undefined) {
        onSwitchTheme(data.theme, false);
    }
}
