import { AspectRatio, Chapter, Verse, VideoConfig } from '@/types/quran';
import { BACKGROUND_PRESETS } from './constants';
import { cleanTranslationText } from './quran-api';
import { isRtlText } from './user-engagement';

export interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  opacity: number;
  pulseSpeed: number;
  angle: number;
}

export function createParticles(count: number, width: number, height: number): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2.8 + 0.8,
      speedY: (Math.random() - 0.4) * 0.4,
      speedX: (Math.random() - 0.5) * 0.3,
      opacity: Math.random() * 0.7 + 0.3,
      pulseSpeed: Math.random() * 0.03 + 0.01,
      angle: Math.random() * Math.PI * 2,
    });
  }
  return particles;
}

export function getCanvasDimensions(aspectRatio: AspectRatio, targetWidth = 1080): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: targetWidth, height: Math.round((targetWidth * 16) / 9) }; // e.g. 1080 x 1920
    case '1:1':
      return { width: targetWidth, height: targetWidth }; // 1080 x 1080
    case '16:9':
      return { width: targetWidth, height: Math.round((targetWidth * 9) / 16) }; // 1920 x 1080
    default:
      return { width: 1080, height: 1920 };
  }
}

/**
 * Wraps text into lines that fit within a maximum width on a 2D canvas context
 */
export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (let n = 0; n < words.length; n++) {
    const testLine = currentLine ? `${currentLine} ${words[n]}` : words[n];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      lines.push(currentLine);
      currentLine = words[n];
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

/**
 * Renders an animated frame to the canvas
 */
export function renderVideoFrame({
  ctx,
  width,
  height,
  config,
  chapter,
  currentVerse,
  verseProgress = 0,
  totalProgress,
  particles,
  time = 0,
  customMediaElement,
  persianTafsirText,
}: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  config: VideoConfig;
  chapter: Chapter | null;
  currentVerse: Verse | null;
  verseProgress?: number; // 0 to 1
  totalProgress?: number; // 0 to 1 across whole video
  particles: Particle[];
  time?: number;
  customMediaElement?: HTMLVideoElement | HTMLImageElement | null;
  persianTafsirText?: string;
}) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const preset =
    BACKGROUND_PRESETS.find((p) => p.id === config.backgroundPreset) ||
    BACKGROUND_PRESETS[0];

  // 1. Draw Background
  ctx.save();
  if (config.videoFilter && config.videoFilter !== 'none') {
    ctx.filter = config.videoFilter;
  }
  
  if (customMediaElement) {
    try {
      ctx.drawImage(customMediaElement, 0, 0, width, height);
    } catch {
      drawPresetBackground(ctx, width, height, preset, time);
    }
  } else {
    drawPresetBackground(ctx, width, height, preset, time);
  }
  ctx.restore();

  // 2. Draw Particles / Motion Effects
  const particlesActive = config.enableParticles !== false && config.particleType !== 'none';
  if (particlesActive) {
    const activeParticleType = config.particleType || preset.particleType || preset.id;
    drawParticles(ctx, width, height, particles, activeParticleType, time);
  }

  // 3. Dark Overlay Vignette for Contrast & Readability
  drawOverlayVignette(ctx, width, height, config.overlayOpacity);

  // 4. Draw Center Verse Card & Calligraphy
  if (currentVerse) {
    drawCenterVerse(
      ctx,
      width,
      height,
      currentVerse,
      chapter,
      config,
      verseProgress,
      preset.accentColor,
      persianTafsirText || currentVerse.persianTafsir
    );
  }

  // 5. Draw Decorative Islamic Border & Footer
  drawIslamicAccents(
    ctx,
    width,
    height,
    config,
    preset.accentColor,
    verseProgress,
    totalProgress
  );

  ctx.restore();
}

function drawPresetBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  preset: (typeof BACKGROUND_PRESETS)[0],
  time: number
) {
  const gradient = ctx.createRadialGradient(
    width / 2 + Math.sin(time * 0.0005) * 80,
    height * 0.45 + Math.cos(time * 0.0006) * 60,
    width * 0.1,
    width / 2,
    height / 2,
    height * 0.75
  );

  gradient.addColorStop(0, preset.gradientColors[1]);
  gradient.addColorStop(0.65, preset.gradientColors[0]);
  gradient.addColorStop(1, preset.gradientColors[2]);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: Particle[],
  particleType: string,
  time: number
) {
  ctx.save();
  for (const p of particles) {
    p.y += p.speedY;
    p.x += p.speedX;
    p.angle += p.pulseSpeed;

    // Wrap around screen
    if (p.y < 0) p.y = height;
    if (p.y > height) p.y = 0;
    if (p.x < 0) p.x = width;
    if (p.x > width) p.x = 0;

    const currentOpacity =
      p.opacity * (0.6 + 0.4 * Math.sin(p.angle + time * 0.002));

    if (particleType === 'emerald' || particleType === 'geometric') {
      // Islamic 8-point geometric star motes
      ctx.strokeStyle = `rgba(16, 185, 129, ${currentOpacity * 0.5})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const s = p.size * 2.2;
      ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    } else if (particleType === 'rain') {
      // Falling raindrops
      ctx.fillStyle = `rgba(6, 182, 212, ${currentOpacity * 0.65})`;
      ctx.fillRect(p.x, p.y, 1.5, p.size * 6);
    } else if (particleType === 'gold' || particleType === 'dust') {
      // Warm glowing golden dust
      ctx.fillStyle = `rgba(245, 158, 11, ${currentOpacity * 0.8})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (particleType === 'glow' || particleType === 'desert') {
      // Soft ambient glowing orb
      ctx.fillStyle = `rgba(216, 180, 254, ${currentOpacity * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (particleType === 'minimal' || particleType === 'oled') {
      // Minimal subtle motes
      ctx.fillStyle = `rgba(255, 255, 255, ${currentOpacity * 0.35})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cosmic stars
      ctx.fillStyle = `rgba(255, 255, 255, ${currentOpacity})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawOverlayVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opacity: number
) {
  // Vignette gradient from edges to center
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.25,
    width / 2,
    height / 2,
    height * 0.65
  );
  vignette.addColorStop(0, `rgba(0, 0, 0, ${opacity * 0.35})`);
  vignette.addColorStop(0.7, `rgba(0, 0, 0, ${opacity * 0.75})`);
  vignette.addColorStop(1, `rgba(0, 0, 0, ${Math.min(opacity * 1.25, 0.95)})`);

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function drawCenterVerse(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  verse: Verse,
  chapter: Chapter | null,
  config: VideoConfig,
  progress: number,
  accentColor: string,
  persianTafsirText?: string
) {
  ctx.save();

  // Subtle breathing float animation
  const floatOffset = config.textMotion ? Math.sin(progress * Math.PI) * 8 : 0;
  const centerY = height * 0.48 + floatOffset;

  // 1. Top Surah & Ayah Header (Ornate Arabic Surah Crown + Clean Reference Subtitle)
  if (config.showSurahBadge && chapter) {
    const badgeY = height * 0.125;
    const titleSize = config.surahTitleFontSize || 32;
    const hasArabicTitle = Boolean(chapter.name_arabic);
    ctx.font = hasArabicTitle
      ? `700 ${Math.round(titleSize * 1.15)}px "${config.arabicFontFamily || 'Amiri Quran'}", "Amiri", serif`
      : `700 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = config.surahTitleColor || '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hasArabicTitle ? `سورة ${chapter.name_arabic}` : `Surah ${chapter.name_simple}`, width / 2, badgeY);

    const subSize = config.badgeFontSize || 20;
    ctx.font = `600 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = config.badgeTextColor || 'rgba(226, 232, 240, 0.92)';
    ctx.fillText(
      `Surah ${chapter.name_simple} • Ayah ${verse.verse_number}`,
      width / 2,
      badgeY + titleSize * 1.08
    );
  }

  // 2. Center Arabic Verse Calligraphy (with smart auto-fit for long verses like Ayat Al-Kursi)
  const paddingX = width * 0.08;
  const maxContentWidth = width - paddingX * 2;

  // Format Arabic text with Ayah end glyph ۝
  const scriptKey = config.arabicScriptType || 'text_uthmani';
  // @ts-ignore
  let rawText = verse[scriptKey] || verse.text_uthmani;
  if (typeof rawText === 'string') {
    rawText = cleanTranslationText(rawText);
  }
  const arabicText = config.showAyahNumber
    ? `${rawText} ۝${toArabicDigits(verse.verse_number)}`
    : rawText;

  const rawTranslationText =
    config.showTranslation && verse.translations && verse.translations[0]
      ? cleanTranslationText(verse.translations[0].text)
      : '';
  const translationIsRtl = isRtlText(rawTranslationText);
  const activePersianText =
    config.showPersianTafsir ? persianTafsirText || verse.persianTafsir || '' : '';

  const baseArabicSize = config.arabicFontSize || 38;
  const baseSubtitleSize = config.translationFontSize || config.persianFontSize || 20;
  const maxAllowedBlockHeight = height * (config.aspectRatio === '16:9' ? 0.54 : 0.62);

  let fitScale = 1;
  let arabicFontSize = baseArabicSize;
  let translationFontSize = baseSubtitleSize;
  let persianFontSize = baseSubtitleSize;
  let arabicLines: string[] = [];
  let englishLines: string[] = [];
  let persianLines: string[] = [];
  let arabicLineHeight = arabicFontSize * 1.7;
  let englishLineHeight = translationFontSize * 1.5;
  let persianLineHeight = persianFontSize * 1.6;
  let totalArabicHeight = 0;
  let totalEnglishHeight = 0;
  let totalPersianHeight = 0;
  let gapBetweenSubtitles = 0;
  let subtitleSpacing = 0;
  let totalBlockHeight = 0;

  for (let pass = 0; pass < 6; pass++) {
    arabicFontSize = Math.max(20, Math.round(baseArabicSize * fitScale));
    translationFontSize = Math.max(12, Math.round(baseSubtitleSize * fitScale));
    persianFontSize = translationFontSize;

    ctx.font = `600 ${arabicFontSize}px "${config.arabicFontFamily || 'Amiri Quran'}", "Amiri", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    arabicLines = wrapText(ctx, arabicText, maxContentWidth);
    arabicLineHeight = arabicFontSize * 1.68;
    totalArabicHeight = arabicLines.length * arabicLineHeight;

    englishLines = [];
    totalEnglishHeight = 0;
    englishLineHeight = translationFontSize * (translationIsRtl ? 1.6 : 1.48);
    if (rawTranslationText) {
      ctx.font = translationIsRtl
        ? `400 ${translationFontSize}px "Vazirmatn", "Amiri", "Plus Jakarta Sans", system-ui, sans-serif`
        : `400 ${translationFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      englishLines = wrapText(ctx, rawTranslationText, maxContentWidth * 0.92);
      if (englishLines.length > 0) {
        totalEnglishHeight = englishLines.length * englishLineHeight;
      }
    }

    persianLines = [];
    totalPersianHeight = 0;
    persianLineHeight = persianFontSize * 1.6;
    if (activePersianText) {
      ctx.font = `400 ${persianFontSize}px "Vazirmatn", "Amiri", "Plus Jakarta Sans", system-ui, sans-serif`;
      persianLines = wrapText(ctx, activePersianText, maxContentWidth * 0.92);
      if (persianLines.length > 0) {
        totalPersianHeight = persianLines.length * persianLineHeight;
      }
    }

    const hasEng = englishLines.length > 0;
    const hasPer = persianLines.length > 0;
    gapBetweenSubtitles = hasEng && hasPer ? Math.round(24 * fitScale) : 0;
    subtitleSpacing = hasEng || hasPer ? Math.round(26 * fitScale) : 0;
    totalBlockHeight =
      totalArabicHeight + subtitleSpacing + totalEnglishHeight + totalPersianHeight + gapBetweenSubtitles;

    if (totalBlockHeight <= maxAllowedBlockHeight || fitScale <= 0.56) {
      break;
    }
    fitScale = Math.max(0.55, fitScale * Math.min(0.88, Math.sqrt(maxAllowedBlockHeight / totalBlockHeight)));
  }

  const hasEnglish = englishLines.length > 0;
  const hasPersian = persianLines.length > 0;
  const hasSubtitles = hasEnglish || hasPersian;

  // Calculate starting Y for balanced center positioning
  let startArabicY = centerY - totalBlockHeight / 2 + arabicLineHeight / 2;

  // Keep generous breathing room below top Surah crown
  const minTopY = config.showSurahBadge && chapter ? height * 0.23 : height * 0.14;
  if (startArabicY < minTopY) {
    startArabicY = minTopY;
  }

  // Draw Central Soft Backdrop Card for ultimate mobile readability
  const cardPadY = 36;
  const cardPadX = 24;
  const cardHeight = totalBlockHeight + cardPadY * 2;
  const cardWidth = maxContentWidth + cardPadX * 2;
  const cardX = (width - cardWidth) / 2;
  const cardY = startArabicY - arabicLineHeight / 2 - cardPadY;

  const cardStyle = config.cardBackgroundPreset || 'glass';
  const cadreAlpha = config.overlayOpacity !== undefined ? config.overlayOpacity : 0.48;

  if (cardStyle !== 'none') {
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardWidth, cardHeight, 28);
    
    const preset = BACKGROUND_PRESETS.find((p) => p.id === cardStyle);
    if (preset) {
      const gradient = ctx.createLinearGradient(cardX, cardY, cardX + cardWidth, cardY + cardHeight);
      gradient.addColorStop(0, preset.gradientColors[1]);
      gradient.addColorStop(0.5, preset.gradientColors[0]);
      gradient.addColorStop(1, preset.gradientColors[2]);
      ctx.fillStyle = gradient;
    } else if (cardStyle === 'light-glass') {
      ctx.fillStyle = `rgba(10, 15, 30, 0.25)`;
    } else if (cardStyle === 'heavy-glass') {
      ctx.fillStyle = `rgba(10, 15, 30, 0.65)`;
    } else if (cardStyle === 'solid') {
      ctx.fillStyle = `rgba(10, 15, 30, 0.75)`;
    } else if (cardStyle === 'pitch-black') {
      ctx.fillStyle = `rgba(0, 0, 0, 0.95)`;
    } else if (cardStyle === 'glass' || cardStyle === 'default') {
      ctx.fillStyle = `rgba(10, 15, 30, 0.48)`;
    } else {
      ctx.fillStyle = `rgba(10, 15, 30, ${cadreAlpha > 0 ? cadreAlpha : 0.48})`;
    }
    
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }

  // Glow Effect behind Arabic text
  if (config.glowEffect) {
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 24;
  }

  // Draw Arabic Calligraphy Lines (with optional RTL live word karaoke highlight)
  const baseArabicColor = config.arabicTextColor || '#FFFFFF';
  const highlightActive = Boolean(config.wordHighlight && progress > 0 && progress < 1);
  ctx.font = `600 ${arabicFontSize}px "${config.arabicFontFamily || 'Amiri Quran'}", "Amiri", serif`;
  ctx.textBaseline = 'middle';

  if (!highlightActive) {
    ctx.fillStyle = baseArabicColor;
    ctx.textAlign = 'center';
    arabicLines.forEach((line, idx) => {
      const lineY = startArabicY + idx * arabicLineHeight;
      ctx.fillText(line, width / 2, lineY);
    });
  } else {
    // Count total words across wrapped lines for smooth RTL recitation sync
    const lineTokens = arabicLines.map((l) => l.split(/\s+/).filter(Boolean));
    const totalWords = lineTokens.reduce((acc, arr) => acc + arr.length, 0);
    const activeWordCutoff = Math.min(totalWords, Math.max(1, Math.ceil(progress * totalWords)));
    let runningWordIdx = 0;

    arabicLines.forEach((line, idx) => {
      const lineY = startArabicY + idx * arabicLineHeight;
      const tokens = lineTokens[idx];
      if (tokens.length <= 1) {
        runningWordIdx += tokens.length;
        const isLit = runningWordIdx <= activeWordCutoff;
        ctx.textAlign = 'center';
        ctx.fillStyle = isLit ? (accentColor || '#10B981') : baseArabicColor;
        ctx.globalAlpha = isLit ? 1 : 0.82;
        ctx.fillText(line, width / 2, lineY);
        ctx.globalAlpha = 1;
        return;
      }

      // Measure full line so words stay centered while lighting up right-to-left
      const fullWidth = ctx.measureText(line).width;
      let cursorRight = width / 2 + fullWidth / 2;
      const spaceWidth = ctx.measureText(' ').width;
      ctx.textAlign = 'right';

      tokens.forEach((tok, tIdx) => {
        runningWordIdx += 1;
        const isCurrentWord = runningWordIdx === activeWordCutoff;
        const isPastWord = runningWordIdx < activeWordCutoff;
        const tokWidth = ctx.measureText(tok).width;

        if (isCurrentWord) {
          ctx.save();
          ctx.shadowColor = accentColor || '#10B981';
          ctx.shadowBlur = 28;
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(tok, cursorRight, lineY);
          ctx.restore();
        } else if (isPastWord) {
          ctx.fillStyle = baseArabicColor;
          ctx.globalAlpha = 1;
          ctx.fillText(tok, cursorRight, lineY);
        } else {
          ctx.fillStyle = baseArabicColor;
          ctx.globalAlpha = 0.75;
          ctx.fillText(tok, cursorRight, lineY);
          ctx.globalAlpha = 1;
        }

        cursorRight -= tokWidth + (tIdx < tokens.length - 1 ? spaceWidth : 0);
      });
    });
    ctx.textAlign = 'center';
    ctx.globalAlpha = 1;
  }

  // Reset shadow for subtitles
  ctx.shadowBlur = 0;

  // Draw Subtitles (English and/or Persian based on position)
  if (hasSubtitles) {
    let currentY =
      startArabicY + (arabicLines.length - 0.5) * arabicLineHeight + subtitleSpacing;

    const drawDivider = (yPos: number) => {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 50, yPos);
      ctx.lineTo(width / 2 + 50, yPos);
      ctx.stroke();
    };

    // Draw top divider after Arabic calligraphy
    drawDivider(currentY - 14);

    // Draw Primary Translation Subtitle function (auto-supports RTL Urdu/Persian/Arabic too)
    const drawEnglishBlock = () => {
      ctx.font = translationIsRtl
        ? `400 ${translationFontSize}px "Vazirmatn", "Amiri", "Plus Jakarta Sans", system-ui, sans-serif`
        : `400 ${translationFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = config.translationTextColor || '#CBD5E1';
      ctx.textAlign = 'center';
      englishLines.forEach((tLine, tIdx) => {
        ctx.fillText(tLine, width / 2, currentY + tIdx * englishLineHeight);
      });
      currentY += totalEnglishHeight;
    };

    // Draw Persian Tafsir Subtitle function
    const drawPersianBlock = () => {
      ctx.font = `400 ${persianFontSize}px "Vazirmatn", "Amiri", "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = config.persianTextColor || '#FDE68A';
      ctx.textAlign = 'center';
      persianLines.forEach((pLine, pIdx) => {
        ctx.fillText(pLine, width / 2, currentY + pIdx * persianLineHeight);
      });
      currentY += totalPersianHeight;
    };

    // Ordering logic based on config.persianTafsirPosition ('under' or 'above')
    if (hasEnglish && hasPersian) {
      if (config.persianTafsirPosition === 'above') {
        // Persian ABOVE English
        drawPersianBlock();
        drawDivider(currentY + 12);
        currentY += gapBetweenSubtitles;
        drawEnglishBlock();
      } else {
        // Persian UNDER English (default)
        drawEnglishBlock();
        drawDivider(currentY + 12);
        currentY += gapBetweenSubtitles;
        drawPersianBlock();
      }
    } else if (hasPersian) {
      drawPersianBlock();
    } else if (hasEnglish) {
      drawEnglishBlock();
    }

    // Draw emerald accent pill under translation (matching user screenshot)
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.roundRect(width / 2 - 24, currentY + 12, 48, 4, 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawIslamicAccents(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: VideoConfig,
  accentColor: string,
  verseProgress: number,
  totalProgress?: number
) {
  ctx.save();

  const barHeight = 4;
  const barY = height - barHeight - 12;
  const barMargin = width * 0.08;
  const barWidth = width - barMargin * 2;

  // Bottom Sleek Progress Bar (Continuous full-filling bar across whole video or per verse)
  if (config.showProgressBar) {
    const progress =
      config.progressBarScope === 'verse'
        ? verseProgress
        : totalProgress !== undefined
        ? totalProgress
        : verseProgress;

    // Background track
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.roundRect(barMargin, barY, barWidth, barHeight, barHeight / 2);
    ctx.fill();

    // Progress fill
    const currentProgressWidth = Math.max(barWidth * Math.min(progress, 1), 6);
    ctx.fillStyle = config.progressBarColor || accentColor;
    ctx.beginPath();
    ctx.roundRect(barMargin, barY, currentProgressWidth, barHeight, barHeight / 2);
    ctx.fill();
  }

  // Subtle watermark / branding at bottom
  if (config.showWatermark) {
    const wmFontSize = config.watermarkFontSize || 18;
    ctx.font = `600 ${wmFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = config.watermarkColor || 'rgba(255, 255, 255, 0.48)';
    const wmText = config.watermarkText?.trim() || 'Quran Video Studio';
    ctx.fillText(wmText, width / 2, barY - 14);
  }

  ctx.restore();
}

/**
 * Converts Western digits to Eastern Arabic numerals (e.g. 1 -> ١)
 */
function toArabicDigits(num: number): string {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return num
    .toString()
    .split('')
    .map((d) => arabicDigits[parseInt(d, 10)] || d)
    .join('');
}
