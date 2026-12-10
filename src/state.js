export function createState() {
    const state = {
        mode: 'TREE', // 'TREE' | 'SCATTER' | 'FOCUS' | 'LETTER'
        focusTarget: null,
        currentPhotoIndex: -1,
        currentThemeIndex: 0,
        isGestureSwitchEnabled: true,
        gestureEnabled: false,
        scatterScale: 1.0,
        gestureBaseSpread: null,
        gestureDebounceTimer: 0,
        hand: { detected: false, x: 0 },
        rotation: { x: 0.15, y: 0 },
        spinVel: { x: 0, y: 0 },
        time: 0,
        wasPointing: false,
        palmCenter: { x: 0.5, y: 0.5 },
        hasPalmCenter: false,
        letterContent: '',
        letterLastTriggerTime: 0,
        musicData: null,
        uiHidden: false,
        isDragging: false,

        setMode(newMode) {
            if (this.mode === newMode) return;
            this.mode = newMode;
            this.spinVel.x = 0;
            this.spinVel.y = 0;
            this.hasPalmCenter = false;
            if (newMode !== 'FOCUS') {
                this.focusTarget = null;
            }
            if (newMode === 'TREE') {
                this.scatterScale = 1.0;
            }
        },
    };

    return state;
}
