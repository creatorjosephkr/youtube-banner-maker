import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface ShortcutsModalProps {
  platformOs?: string;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[][];
  ko: string;
  en: string;
}

interface ShortcutSection {
  id: string;
  titleKo: string;
  titleEn: string;
  items: ShortcutRow[];
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ platformOs, onClose }) => {
  const { tr, isKo } = useI18n();
  const [query, setQuery] = useState('');

  const isMac = useMemo(() => {
    if (platformOs === 'macos') return true;
    if (platformOs === 'windows' || platformOs === 'linux') return false;
    return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
  }, [platformOs]);

  const mod = isMac ? '⌘' : 'Ctrl';
  const alt = isMac ? '⌥' : 'Alt';
  const shift = isMac ? '⇧' : 'Shift';
  const del = isMac ? '⌫' : 'Del';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const sections: ShortcutSection[] = useMemo(
    () => [
      {
        id: 'file-edit',
        titleKo: '파일 및 편집',
        titleEn: 'File & Edit',
        items: [
          { keys: [[mod, 'S']], ko: '프로젝트 저장', en: 'Save project' },
          { keys: [[mod, shift, 'S']], ko: '다른 이름으로 저장', en: 'Save project as' },
          { keys: [[mod, 'O']], ko: '프로젝트 열기', en: 'Open project' },
          { keys: [[mod, 'Z']], ko: '실행 취소', en: 'Undo' },
          { keys: [[mod, shift, 'Z'], [mod, 'Y']], ko: '다시 실행', en: 'Redo' },
          { keys: [['F1']], ko: '기본 사용방법 가이드 열기', en: 'Open user guide' },
          { keys: [[mod, '/']], ko: '단축키 안내 열기', en: 'Open keyboard shortcuts' },
        ],
      },
      {
        id: 'tools',
        titleKo: '도구 전환 및 브러시',
        titleEn: 'Tools & Brush',
        items: [
          { keys: [['V']], ko: '선택 / 이동 도구', en: 'Select / Move tool' },
          { keys: [['T']], ko: '텍스트 도구', en: 'Text tool' },
          { keys: [['B']], ko: '붓 그리기 도구', en: 'Brush tool' },
          { keys: [['P']], ko: '펜 도구', en: 'Pen tool' },
          { keys: [['+'], ['=']], ko: '펜 기준점 추가 도구 (펜 도구 사용 시)', en: 'Add Anchor Point (in Pen tool)' },
          { keys: [['-']], ko: '펜 기준점 삭제 도구 (펜 도구 사용 시)', en: 'Delete Anchor Point (in Pen tool)' },
          { keys: [['['], [']']], ko: '붓 크기 조절 (±2px)', en: 'Adjust brush size (±2px)' },
          { keys: [[shift, '['], [shift, ']']], ko: '붓 크기 크게 조절 (±10px)', en: 'Adjust brush size fast (±10px)' },
          { keys: [['Esc']], ko: '배치 대기 스탬프·클립아트·화살표 취소', en: 'Cancel pending stamp, clipart, or arrow' },
        ],
      },
      {
        id: 'view-nav',
        titleKo: '화면 확대·축소 및 이동',
        titleEn: 'View & Navigation',
        items: [
          { keys: [['+'], ['=']], ko: '화면 확대', en: 'Zoom in' },
          { keys: [['-']], ko: '화면 축소', en: 'Zoom out' },
          { keys: [['0']], ko: '화면에 맞추기', en: 'Zoom to fit' },
          { keys: [['1']], ko: '100% 실제 크기로 보기', en: 'Zoom to 100%' },
          {
            keys: [[alt, isKo ? '휠' : 'Wheel'], ['Ctrl', isKo ? '휠' : 'Wheel']],
            ko: '커서 위치 기준 자유 확대/축소',
            en: 'Cursor-anchored zoom',
          },
          {
            keys: [['Space', isKo ? '드래그' : 'Drag']],
            ko: '캔버스 화면 이동 (마우스 휠 클릭 드래그 가능)',
            en: 'Pan canvas (middle-click drag also supported)',
          },
          {
            keys: [[mod, isKo ? '빈 캔버스 드래그' : 'Drag empty canvas']],
            ko: '배경 이미지 위치 이동',
            en: 'Move background image position',
          },
        ],
      },
      {
        id: 'layers-objects',
        titleKo: '레이어 및 개체 조작',
        titleEn: 'Layers & Objects',
        items: [
          { keys: [[mod, 'J']], ko: '선택한 레이어 복제', en: 'Duplicate selected layer(s)' },
          { keys: [[alt, isKo ? '드래그' : 'Drag']], ko: '개체 복제하며 이동', en: 'Duplicate while dragging object' },
          { keys: [[del]], ko: '선택한 레이어 삭제', en: 'Delete selected layer(s)' },
          { keys: [['←', '↑', '→', '↓']], ko: '선택 레이어 1px 미세 이동', en: 'Nudge selected layer by 1px' },
          { keys: [[shift, '← ↑ → ↓']], ko: '선택 레이어 10px 이동', en: 'Nudge selected layer by 10px' },
          {
            keys: [[shift, isKo ? '클릭' : 'Click'], [mod, isKo ? '클릭' : 'Click']],
            ko: '여러 개체 다중 선택 / 해제',
            en: 'Multi-select / toggle objects',
          },
          {
            keys: [[shift, isKo ? '드래그' : 'Drag']],
            ko: '정사각형·정원·수평/수직 고정, 45° 회전 스냅, 이미지 비율 잠금 해제',
            en: 'Constrain shape/angle, 45° rotation snap, unlock image ratio',
          },
          {
            keys: [[alt, isKo ? '이동' : 'Move'], [mod, isKo ? '이동' : 'Move']],
            ko: '스마트 스냅 일시 해제',
            en: 'Temporarily disable smart snap',
          },
          { keys: [[mod, 'Enter']], ko: '텍스트 인라인 편집 완료', en: 'Finish inline text editing' },
          { keys: [['Esc']], ko: '텍스트 인라인 편집 취소', en: 'Cancel inline text editing' },
        ],
      },
      {
        id: 'marquee-lasso',
        titleKo: '선택 영역 (마킹 / 올가미)',
        titleEn: 'Marquee & Lasso Selection',
        items: [
          { keys: [[shift, isKo ? '드래그/클릭' : 'Drag / Click']], ko: '기존 선택 영역에 추가', en: 'Add to existing selection' },
          { keys: [[alt, isKo ? '드래그/클릭' : 'Drag / Click']], ko: '기존 선택 영역에서 제외', en: 'Subtract from selection' },
          { keys: [['Enter'], [mod, 'Enter']], ko: '다각형 올가미 선택 완료', en: 'Complete polygonal lasso selection' },
          { keys: [[mod, 'J']], ko: '선택 영역을 새 레이어로 복제', en: 'Duplicate selection to new layer' },
          { keys: [[mod, 'C']], ko: '선택 영역 복사', en: 'Copy selection' },
          { keys: [[mod, 'V']], ko: '복사한 선택 영역 붙여넣기', en: 'Paste copied selection' },
          { keys: [[del]], ko: '이미지에서 선택 영역 삭제', en: 'Delete selection from image' },
          { keys: [[mod, 'D'], ['Esc']], ko: '선택 영역 해제', en: 'Deselect marquee' },
        ],
      },
      {
        id: 'pen-path',
        titleKo: '펜 도구 및 패스 편집',
        titleEn: 'Pen Tool & Path Editing',
        items: [
          { keys: [[mod, isKo ? '기준점 드래그' : 'Drag anchor']], ko: '기준점 위치 이동', en: 'Move anchor point' },
          {
            keys: [[alt, isKo ? '기준점/핸들 드래그' : 'Drag anchor / handle']],
            ko: '곡선 핸들 변환 또는 대칭 해제',
            en: 'Convert curve handle or break symmetry',
          },
          { keys: [[mod, 'Z']], ko: '패스 작업 실행 취소', en: 'Undo pen path step' },
          { keys: [[mod, shift, 'Z'], [mod, 'Y']], ko: '패스 작업 다시 실행', en: 'Redo pen path step' },
          { keys: [[del]], ko: '마지막 기준점 삭제 (열린 패스)', en: 'Delete last anchor point (open path)' },
          { keys: [['Enter']], ko: '닫힌 패스 오려내기 적용 / 열린 패스 완료', en: 'Apply closed path cutout / finish open path' },
          { keys: [[mod, 'Enter']], ko: '패스를 선택 영역(마킹)으로 변환', en: 'Convert path to marquee selection' },
          { keys: [['Esc']], ko: '작성 중인 패스 취소', en: 'Cancel active pen path' },
        ],
      },
      {
        id: 'bg-remove',
        titleKo: '배경 제거 창',
        titleEn: 'Background Removal Modal',
        items: [
          { keys: [[mod, 'Z']], ko: '실행 취소', en: 'Undo' },
          { keys: [[mod, shift, 'Z'], [mod, 'Y']], ko: '다시 실행', en: 'Redo' },
          { keys: [['['], [']']], ko: '복원·지우기 브러시 크기 조절', en: 'Adjust restore / erase brush size' },
          { keys: [['Space', isKo ? '드래그' : 'Drag']], ko: '이미지 화면 이동', en: 'Pan image' },
          { keys: [[alt, isKo ? '휠' : 'Wheel']], ko: '이미지 확대/축소', en: 'Zoom image' },
          { keys: [[del]], ko: '빠른 선택 영역 삭제 (색상 제거 모드)', en: 'Delete quick selection (color mode)' },
          { keys: [['Esc']], ko: '빠른 선택 해제', en: 'Clear quick selection' },
        ],
      },
    ],
    [mod, alt, shift, del, isKo]
  );

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections
      .map((sec) => {
        const titleMatch =
          sec.titleKo.toLowerCase().includes(q) || sec.titleEn.toLowerCase().includes(q);
        if (titleMatch) return sec;
        const matchedItems = sec.items.filter((item) => {
          const descMatch = item.ko.toLowerCase().includes(q) || item.en.toLowerCase().includes(q);
          const keyMatch = item.keys.some((combo) =>
            combo.some((k) => k.toLowerCase().includes(q))
          );
          return descMatch || keyMatch;
        });
        return { ...sec, items: matchedItems };
      })
      .filter((sec) => sec.items.length > 0);
  }, [sections, query]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width: 820, maxWidth: '94vw', maxHeight: '88vh' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Keyboard size={16} color="var(--accent)" />
            <span>{tr('단축키 안내', 'Keyboard Shortcuts')}</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} title={tr('닫기 (Esc)', 'Close (Esc)')}>
            <span>{tr('닫기', 'Close')}</span>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr('단축키 또는 기능 검색...', 'Search shortcuts or actions...')}
                style={{ width: '100%', paddingLeft: 32, height: 32, fontSize: 12 }}
              />
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              {isMac ? tr('macOS 기준 표시', 'Showing macOS keys') : tr('Windows/Linux 기준 표시', 'Showing Windows/Linux keys')}
            </div>
          </div>

          {filteredSections.length === 0 ? (
            <div
              className="panel-card"
              style={{
                padding: 28,
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
                fontSize: 12,
              }}
            >
              {tr('일치하는 단축키가 없습니다.', 'No matching shortcuts found.')}
            </div>
          ) : (
            <div className="shortcuts-grid">
              {filteredSections.map((sec) => (
                <div key={sec.id} className="panel-card" style={{ padding: 14, gap: 8 }}>
                  <div className="panel-card-title" style={{ marginBottom: 2 }}>
                    <span>{tr(sec.titleKo, sec.titleEn)}</span>
                    <span style={{ fontWeight: 500, opacity: 0.7 }}>{sec.items.length}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {sec.items.map((item, idx) => (
                      <div key={idx} className="shortcut-row">
                        <span className="shortcut-desc">{tr(item.ko, item.en)}</span>
                        <span className="shortcut-combos">
                          {item.keys.map((combo, cIdx) => (
                            <React.Fragment key={cIdx}>
                              {cIdx > 0 && <span className="shortcut-or">/</span>}
                              <span className="shortcut-combo">
                                {combo.map((k, kIdx) => (
                                  <React.Fragment key={kIdx}>
                                    {kIdx > 0 && <span className="shortcut-plus">+</span>}
                                    <kbd className="shortcut-kbd">{k}</kbd>
                                  </React.Fragment>
                                ))}
                              </span>
                            </React.Fragment>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
