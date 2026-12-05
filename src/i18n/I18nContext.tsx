import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type AppLanguage = 'ar' | 'fr' | 'en';

const STORAGE_LANG_KEY = 'nagham_lang_v2';

export interface Translations {
  appName: string;
  navHome: string;
  navHomeFull: string;
  navExplore: string;
  navLibrary: string;
  headerHomeSubtitle: string;
  headerExploreSubtitle: string;
  headerLibrarySubtitle: string;
  importLocalAudio: string;
  newPlaylist: string;
  playlistsAndLibrary: string;
  similarRadio: string;
  searchPlaceholder: string;
  searchButton: string;
  clearSearch: string;
  resultsFor: (q: string) => string;
  combinedSearchSub: string;
  playAll: string;
  closeSearch: string;
  allCount: (n: number) => string;
  searchingWait: string;
  noSearchMatch: string;
  noSearchToast: string;
  searchErrorToast: string;
  filterAll: string;
  filterArabic: string;
  filterClassics: string;
  filterRai: string;
  filterGlobal: string;
  filterFocus: string;
  listenAgain: string;
  trendingOnYt: string;
  directFromYt: string;
  quickPicks: string;
  instantPlaySub: string;
  playList: string;
  curatedMixes: string;
  curatedMixesSub: string;
  tracksCount: (n: number) => string;
  exploreHeading: string;
  exploreSub: string;
  globalCharts: string;
  libraryTitle: string;
  librarySub: string;
  importAudioBtn: string;
  newPlaylistBtn: string;
  playlistNamePlaceholder: string;
  savePlaylist: string;
  cancel: string;
  tabLiked: (n: number) => string;
  tabPlaylists: (n: number) => string;
  tabDownloads: (n: number) => string;
  tabLocal: (n: number) => string;
  tabYouTubeAccount: string;
  emptyLikedHint: string;
  emptyDownloadsHint: string;
  deleteAllDownloads: string;
  allDownloadsClearedToast: string;
  systemPlaylistLabel: string;
  personalPlaylistLabel: string;
  ytAccountPlaylistLabel: string;
  emptyLocalHint: string;
  chooseAudioFiles: string;
  localTrackArtist: string;
  localTrackAlbum: string;
  localTrackPlays: string;
  localTrackGenre: string;
  importedLocalToast: (n: number) => string;
  // Player bar & Now Playing
  play: string;
  pause: string;
  next: string;
  prev: string;
  shuffle: string;
  repeat: string;
  like: string;
  unlike: string;
  mute: string;
  unmute: string;
  fullScreen: string;
  minimizePlayer: string;
  playerTitleAria: (title: string) => string;
  stageSong: string;
  stageVideo: string;
  stageVisualizer: string;
  sleepTimer: string;
  sleepTimerTitle: string;
  sleepOff: string;
  sleepMinutes: (m: number) => string;
  sleepActiveNote: (m: number) => string;
  sleepCanceledToast: string;
  sleepSetToast: (m: number) => string;
  sleepAutoPausedToast: string;
  shareTrack: string;
  sharePromptText: (title: string, artist: string) => string;
  copiedLinkToast: string;
  songVolume: string;
  songVolumeAria: string;
  volumeMuted: string;
  volumeDecrease: string;
  volumeIncrease: string;
  addToPlaylist: string;
  tabUpNext: string;
  tabLyrics: string;
  tabRelated: string;
  emptyQueue: string;
  loadingRelated: string;
  // Action Modals
  playNext: string;
  addToQueue: string;
  startRadio: string;
  addToLiked: string;
  removeFromLiked: string;
  saveInPlaylist: string;
  newPlaylistShort: string;
  create: string;
  noPlaylistsYet: string;
  alreadyAdded: string;
  add: string;
  close: string;
  closePlaylist: string;
  playShuffle: string;
  deletePlaylist: string;
  emptyPlaylistHint: string;
  trackOptionsAria: (title: string) => string;
  addedLikedToast: string;
  removedLikedToast: string;
  playNextToast: (title: string) => string;
  addedQueueToast: (title: string) => string;
  startingRadioToast: (title: string) => string;
  createdPlaylistToast: (title: string) => string;
  addedToPlaylistToast: string;
  deletedPlaylistToast: string;
  // PWA
  pwaBannerTitle: string;
  pwaBannerSub: string;
  pwaInstallBtn: string;
  pwaCompactBtn: string;
  pwaFullBtn: string;
  pwaModalTitle: string;
  pwaModalSub: string;
  pwaGotIt: string;
  offlineBanner: string;
  // YouTube Account & Google Login
  ytSignInShort: string;
  ytAccountTitle: string;
  ytAccountSub: string;
  googleSignInLabel: string;
  googleReconnectLabel: string;
  ytConnectCardTitle: string;
  ytConnectCardDesc: string;
  ytSessionExpiredHint: string;
  ytAccountFeatures: string[];
  ytSignedInToast: (name: string) => string;
  ytSignedOutToast: string;
  ytSignInErrorToast: string;
  ytSyncing: string;
  ytRefresh: string;
  ytSignOut: string;
  ytOpenInLibrary: string;
  ytSubscribersLabel: string;
  ytVideosLabel: string;
  ytLikedSectionTitle: string;
  ytLikedSectionEmpty: string;
  ytPlaylistsSectionTitle: string;
  ytPlaylistsSectionEmpty: string;
  ytSubscriptionsTitle: string;
  ytSubscriptionsEmpty: string;
  ytFromYourAccount: string;
  ytLoadingPlaylistToast: string;
  ytNoChannelNote: string;
  ytApiNotEnabledError: string;
  ytInsufficientScopeError: string;
  ytLinkedSuccessStatus: string;
  // Artist / Singer Channel Inspector
  inspectChannel: string;
  inspectChannelShort: string;
  loadingChannel: string;
  verifiedArtist: string;
  channelTopSongs: string;
  officialMusicReleases: string;
  channelBioTitle: string;
  openOnYouTube: string;
  channelSearchHint: string;
  channelInspectPlaceholder: string;
  channelInspectBtn: string;
  channelNotFoundError: string;
  ytEmbedRestrictedToast: string;
  downloadTrack: string;
  downloadingTrack: string;
  downloadedTrack: string;
  downloadOfflineToast: (title: string) => string;
  removeOfflineToast: (title: string) => string;
  offlineDownloadsTitle: string;
  languageLabel: string;
}

const AR: Translations = {
  appName: 'نغم',
  navHome: 'الرئيسية',
  navHomeFull: 'الرئيسية والبحث',
  navExplore: 'استكشاف',
  navLibrary: 'المكتبة',
  headerHomeSubtitle: 'الرئيسية · البحث المباشر في YouTube و YouTube Music',
  headerExploreSubtitle: 'استكشاف التصنيفات وقوائم التشغيل',
  headerLibrarySubtitle: 'مكتبتك وحسابك في يوتيوب',
  importLocalAudio: 'تشغيل ملفات جهازك',
  newPlaylist: 'قائمة تشغيل جديدة',
  playlistsAndLibrary: 'قوائم يوتيوب ومكتبتك',
  similarRadio: 'راديو مشابه',
  searchPlaceholder: 'ابحث في YouTube و YouTube Music معاً (أغنية، فنان، ألبوم)...',
  searchButton: 'بحث',
  clearSearch: 'مسح البحث',
  resultsFor: (q) => `نتائج "${q}"`,
  combinedSearchSub: 'يجمع بين أغاني YouTube Music الرسمية ومقاطع YouTube',
  playAll: 'تشغيل الكل',
  closeSearch: 'إغلاق البحث',
  allCount: (n) => `الكل (${n})`,
  searchingWait: 'جاري البحث في YouTube و YouTube Music...',
  noSearchMatch: 'لا توجد نتائج مطابقة لهذا التصنيف. جرّب كلمة بحث أخرى.',
  noSearchToast: 'لم يتم العثور على نتائج مطابقة في يوتيوب أو يوتيوب ميوزك',
  searchErrorToast: 'تعذر الاتصال بخدمة البحث حالياً',
  filterAll: 'الكل',
  filterArabic: 'عربي رائج',
  filterClassics: 'طرب وكلاسيك',
  filterRai: 'راي وبوب',
  filterGlobal: 'عالمي',
  filterFocus: 'تركيز ولو-فاي',
  listenAgain: 'استمع مجدداً',
  trendingOnYt: 'الأكثر رواجاً على يوتيوب',
  directFromYt: 'مباشرة من مكتبة يوتيوب ويوتيوب ميوزك',
  quickPicks: 'اختيارات سريعة من يوتيوب',
  instantPlaySub: 'تشغيل فوري · مع دعم الفيديو أو الصوت فقط',
  playList: 'تشغيل القائمة',
  curatedMixes: 'قوائم موسيقية متجددة',
  curatedMixesSub: 'تشكيلات مختارة من أشهر أغاني يوتيوب العربية والعالمية',
  tracksCount: (n) => `${n} مقاطع`,
  exploreHeading: 'استكشف الفنانين والأنواع الموسيقية',
  exploreSub: 'اختر أي فنان أو نوع موسيقي لفتحه مباشرة في البحث الموحد بالرئيسية',
  globalCharts: 'سباق الأغاني العالمي على يوتيوب',
  libraryTitle: 'مكتبتك',
  librarySub: 'حسابك في يوتيوب، الأغاني المفضلة، قوائم التشغيل، وملفاتك المحلية',
  importAudioBtn: 'استيراد صوتيات',
  newPlaylistBtn: 'قائمة جديدة',
  playlistNamePlaceholder: 'اكتب اسم قائمة التشغيل الجديدة...',
  savePlaylist: 'حفظ القائمة',
  cancel: 'إلغاء',
  tabLiked: (n) => `المفضلة (${n})`,
  tabPlaylists: (n) => `قوائم التشغيل (${n})`,
  tabDownloads: (n) => `المحملة (${n})`,
  tabLocal: (n) => `ملفات الجهاز (${n})`,
  tabYouTubeAccount: 'حسابي في يوتيوب',
  emptyLikedHint: 'اضغط على أيقونة القلب بجانب أي أغنية لحفظها هنا',
  emptyDownloadsHint:
    'لا توجد أغاني محملة بعد — يمكنك تحميل أي أغنية بالضغط على زر الخيارات (⋮) واختيار تحميل للاستماع بدون إنترنت',
  deleteAllDownloads: 'مسح كل التنزيلات',
  allDownloadsClearedToast: 'تم مسح جميع التنزيلات المحفوظة',
  systemPlaylistLabel: 'قائمة يوتيوب',
  personalPlaylistLabel: 'قائمتك الشخصية',
  ytAccountPlaylistLabel: 'من حسابك في يوتيوب',
  emptyLocalHint: 'شغّل ملفات MP3 أو WAV أو M4A المحفوظة على هاتفك مباشرة',
  chooseAudioFiles: 'اختيار ملفات صوتية',
  localTrackArtist: 'ملف من جهازك',
  localTrackAlbum: 'المكتبة المحلية',
  localTrackPlays: 'محلي',
  localTrackGenre: 'ملف صوتي',
  importedLocalToast: (n) => `تم استيراد ${n} ملف صوتي بنجاح`,
  play: 'تشغيل',
  pause: 'إيقاف مؤقت',
  next: 'التالي',
  prev: 'السابق',
  shuffle: 'تبديل العشوائي',
  repeat: 'تكرار',
  like: 'إعجاب بالمقطع',
  unlike: 'إزالة الإعجاب',
  mute: 'كتم الصوت',
  unmute: 'إلغاء الكتم',
  fullScreen: 'ملء الشاشة',
  minimizePlayer: 'تصغير المشغل',
  playerTitleAria: (title) => `المشغل الكامل: ${title}`,
  stageSong: 'أغنية',
  stageVideo: 'فيديو',
  stageVisualizer: 'الموجات',
  sleepTimer: 'مؤقت النوم',
  sleepTimerTitle: 'مؤقت إيقاف التشغيل',
  sleepOff: 'إيقاف المؤقت',
  sleepMinutes: (m) => `بعد ${m} دقيقة`,
  sleepActiveNote: (m) => `سيتوقف التشغيل تلقائياً خلال ${m} دقيقة`,
  sleepCanceledToast: 'تم إلغاء مؤقت النوم',
  sleepSetToast: (m) => `تم ضبط مؤقت النوم على ${m} دقيقة`,
  sleepAutoPausedToast: 'تم إيقاف التشغيل تلقائياً بواسطة مؤقت النوم',
  shareTrack: 'مشاركة المقطع',
  sharePromptText: (title, artist) => `استمع إلى "${title}" — ${artist}`,
  copiedLinkToast: 'تم نسخ رابط الأغنية',
  songVolume: 'قوة صوت الأغنية',
  songVolumeAria: 'التحكم في قوة صوت الأغنية',
  volumeMuted: 'مكتوم',
  volumeDecrease: 'خفض صوت الأغنية',
  volumeIncrease: 'رفع صوت الأغنية',
  addToPlaylist: 'إضافة إلى قائمة تشغيل',
  tabUpNext: 'التالي',
  tabLyrics: 'الكلمات',
  tabRelated: 'مشابهة',
  emptyQueue: 'قائمة الانتظار فارغة',
  loadingRelated: 'جاري جلب المقاطع المشابهة من يوتيوب...',
  playNext: 'التشغيل تالياً',
  addToQueue: 'إضافة إلى قائمة الانتظار',
  startRadio: 'بدء راديو مقاطع مشابهة',
  addToLiked: 'إضافة إلى الأغاني المفضلة',
  removeFromLiked: 'إزالة من الأغاني المفضلة',
  saveInPlaylist: 'حفظ في قائمة تشغيل',
  newPlaylistShort: 'اسم قائمة جديدة...',
  create: 'إنشاء',
  noPlaylistsYet: 'لا توجد قوائم شخصية بعد — أنشئ قائمة جديدة بالأعلى',
  alreadyAdded: 'مضاف مسبقاً',
  add: 'إضافة',
  close: 'إغلاق',
  closePlaylist: 'إغلاق القائمة',
  playShuffle: 'عشوائي',
  deletePlaylist: 'حذف القائمة',
  emptyPlaylistHint:
    'هذه القائمة فارغة حالياً. أضف مقاطع من زر الخيارات (⋮) بجانب أي مقطع.',
  trackOptionsAria: (title) => `خيارات ${title}`,
  addedLikedToast: 'تمت الإضافة إلى الأغاني المفضلة',
  removedLikedToast: 'تمت الإزالة من الأغاني المفضلة',
  playNextToast: (title) => `سيتم تشغيل "${title}" تالياً`,
  addedQueueToast: (title) => `أُضيف "${title}" إلى قائمة الانتظار`,
  startingRadioToast: (title) => `جاري تشغيل راديو "${title}" من يوتيوب...`,
  createdPlaylistToast: (title) => `تم إنشاء قائمة "${title}"`,
  addedToPlaylistToast: 'تمت الإضافة إلى قائمة التشغيل',
  deletedPlaylistToast: 'تم حذف قائمة التشغيل',
  pwaBannerTitle: 'تثبيت التطبيق على الشاشة الرئيسية',
  pwaBannerSub: 'تجربة مستقلة بملء الشاشة كتطبيق أصلي (PWA)',
  pwaInstallBtn: 'تثبيت التطبيق',
  pwaCompactBtn: 'تثبيت',
  pwaFullBtn: 'تثبيت التطبيق على الهاتف',
  pwaModalTitle: 'تثبيت تطبيق نغم (PWA)',
  pwaModalSub: 'يعمل كتطبيق مستقل بملء الشاشة على هاتفك',
  pwaGotIt: 'فهمت',
  offlineBanner: 'وضع عدم الاتصال — يتم تشغيل المقاطع المخزنة محلياً',
  ytSignInShort: 'دخول يوتيوب',
  ytAccountTitle: 'حسابك في YouTube',
  ytAccountSub: 'افتح قوائمك، إعجاباتك، وقنواتك المشترك بها داخل التطبيق',
  googleSignInLabel: 'تسجيل الدخول بحساب Google',
  googleReconnectLabel: 'إعادة تنشيط جلسة YouTube',
  ytConnectCardTitle: 'سجّل الدخول لفتح حسابك في يوتيوب',
  ytConnectCardDesc:
    'اربط حسابك في Google وYouTube للوصول إلى قوائم التشغيل الخاصة بك، الأغاني التي أعجبتك، واشتراكاتك.',
  ytSessionExpiredHint:
    'أنت مسجل دخولك؛ اضغط أدناه لتجديد الوصول المباشر إلى بيانات قناتك في يوتيوب.',
  ytAccountFeatures: [
    'عرض ملف قناتك وصورتك الشخصية في يوتيوب',
    'تشغيل قوائم التشغيل الخاصة بك على يوتيوب',
    'تصفح وتشغيل الفيديوهات والأغاني التي أعجبتك',
    'الوصول السريع إلى القنوات التي تشترك بها',
  ],
  ytSignedInToast: (name) => `مرحباً بك، تم فتح حساب يوتيوب (${name})`,
  ytSignedOutToast: 'تم تسجيل الخروج من حساب يوتيوب',
  ytSignInErrorToast: 'تعذر إتمام تسجيل الدخول. تأكد من السماح للنوافذ المنبثقة.',
  ytSyncing: 'جاري مزامنة بيانات حسابك في يوتيوب...',
  ytRefresh: 'تحديث بيانات يوتيوب',
  ytSignOut: 'تسجيل الخروج',
  ytOpenInLibrary: 'عرض حسابي في المكتبة',
  ytSubscribersLabel: 'مشترك',
  ytVideosLabel: 'فيديو',
  ytLikedSectionTitle: 'أعجبتني على يوتيوب',
  ytLikedSectionEmpty: 'لا توجد مقاطع معجب بها ظاهر حالياً في حسابك.',
  ytPlaylistsSectionTitle: 'قوائم التشغيل في حسابي',
  ytPlaylistsSectionEmpty: 'لم يتم العثور على قوائم تشغيل في قناتك.',
  ytSubscriptionsTitle: 'القنوات المشترك بها',
  ytSubscriptionsEmpty: 'لا توجد اشتراكات متاحة للعرض.',
  ytFromYourAccount: 'من حسابك في يوتيوب',
  ytLoadingPlaylistToast: 'جاري تحميل أغاني القائمة من يوتيوب...',
  ytNoChannelNote:
    'تم تسجيل الدخول بحساب Google، ولم يُعثر على قناة يوتيوب منشأة لهذا الحساب بعد.',
  ytApiNotEnabledError:
    'تم تسجيل الدخول بحساب Google بنجاح، لكن واجهة YouTube Data API v3 غير مفعّلة بعد في مشروع Google Cloud (فعّلها ليتم جلب قوائمك الخاصة وإعجاباتك).',
  ytInsufficientScopeError:
    'لم يتم منح صلاحية قراءة حساب يوتيوب. اضغط "إعادة تنشيط جلسة YouTube" ووافق على صلاحية YouTube.',
  ytLinkedSuccessStatus: 'حسابك مرتبط بيوتيوب بنجاح',
  inspectChannel: 'فحص قناة المغني',
  inspectChannelShort: 'قناة المغني',
  loadingChannel: 'جاري فحص قناة المغني وجلب أغانيه...',
  verifiedArtist: 'قناة فنان رسمية',
  channelTopSongs: 'أغاني ومقاطع القناة',
  officialMusicReleases: 'إصدارات YouTube Music الرسمية',
  channelBioTitle: 'نبذة عن القناة',
  openOnYouTube: 'فتح في يوتيوب',
  channelSearchHint: 'يمكنك فحص قناة أي مغني مباشرة من اسمه أو من قائمة خيارات الأغنية',
  channelInspectPlaceholder: 'اكتب اسم مغني أو قناة يوتيوب لفحصها (مثال: عمرو دياب، فيروز)...',
  channelInspectBtn: 'فحص القناة',
  channelNotFoundError: 'تعذر العثور على قناة لهذا المغني، جرّب اسماً أوضح.',
  ytEmbedRestrictedToast: 'هذا الفيديو مقيد التضمين على يوتيوب — يتم الانتقال للتالي',
  downloadTrack: 'تحميل للاستماع بدون إنترنت',
  downloadingTrack: 'جاري التحميل...',
  downloadedTrack: 'محمل بدون إنترنت',
  downloadOfflineToast: (title) => `تم تحميل "${title}" للاستماع بدون إنترنت`,
  removeOfflineToast: (title) => `تمت إزالة التحميل لـ "${title}"`,
  offlineDownloadsTitle: 'التنزيلات المحفوظة',
  languageLabel: 'اللغة',
};

const FR: Translations = {
  appName: 'Nagham',
  navHome: 'Accueil',
  navHomeFull: 'Accueil & Recherche',
  navExplore: 'Explorer',
  navLibrary: 'Bibliothèque',
  headerHomeSubtitle: 'Accueil · Recherche directe YouTube & YouTube Music',
  headerExploreSubtitle: 'Explorer les genres et playlists',
  headerLibrarySubtitle: 'Votre bibliothèque et compte YouTube',
  importLocalAudio: 'Lire vos fichiers audio',
  newPlaylist: 'Nouvelle playlist',
  playlistsAndLibrary: 'Playlists & Bibliothèque',
  similarRadio: 'Radio similaire',
  searchPlaceholder:
    'Rechercher sur YouTube et YouTube Music (titre, artiste, album)...',
  searchButton: 'Rechercher',
  clearSearch: 'Effacer la recherche',
  resultsFor: (q) => `Résultats pour "${q}"`,
  combinedSearchSub:
    'Regroupe les titres officiels YouTube Music et les vidéos YouTube',
  playAll: 'Tout lire',
  closeSearch: 'Fermer',
  allCount: (n) => `Tout (${n})`,
  searchingWait: 'Recherche sur YouTube et YouTube Music...',
  noSearchMatch:
    'Aucun résultat pour ce filtre. Essayez un autre mot-clé.',
  noSearchToast:
    'Aucun résultat trouvé sur YouTube ou YouTube Music',
  searchErrorToast: 'Impossible de contacter le service de recherche',
  filterAll: 'Tout',
  filterArabic: 'Tendances arabes',
  filterClassics: 'Classiques',
  filterRai: 'Raï & Pop',
  filterGlobal: 'Hits mondiaux',
  filterFocus: 'Focus & Lo-Fi',
  listenAgain: 'Écouter encore',
  trendingOnYt: 'Tendances sur YouTube',
  directFromYt: 'En direct de YouTube & YouTube Music',
  quickPicks: 'Sélections rapides YouTube',
  instantPlaySub: 'Lecture instantanée · Mode vidéo ou audio',
  playList: 'Lire la liste',
  curatedMixes: 'Playlists renouvelées',
  curatedMixesSub:
    'Sélections des plus grands succès arabes et internationaux sur YouTube',
  tracksCount: (n) => `${n} titres`,
  exploreHeading: 'Explorer les artistes et styles',
  exploreSub:
    'Choisissez un artiste ou un style pour lancer la recherche unifiée à l’accueil',
  globalCharts: 'Top mondial sur YouTube',
  libraryTitle: 'Bibliothèque',
  librarySub:
    'Votre compte YouTube, favoris, playlists et fichiers locaux',
  importAudioBtn: 'Importer audio',
  newPlaylistBtn: 'Nouvelle playlist',
  playlistNamePlaceholder: 'Nom de la nouvelle playlist...',
  savePlaylist: 'Enregistrer',
  cancel: 'Annuler',
  tabLiked: (n) => `Favoris (${n})`,
  tabPlaylists: (n) => `Playlists (${n})`,
  tabDownloads: (n) => `Téléchargements (${n})`,
  tabLocal: (n) => `Fichiers (${n})`,
  tabYouTubeAccount: 'Mon compte YouTube',
  emptyLikedHint:
    'Touchez l’icône cœur à côté d’un titre pour l’enregistrer ici',
  emptyDownloadsHint:
    'Aucun titre téléchargé — touchez le menu (⋮) d’une chanson puis « Télécharger pour écouter hors-ligne »',
  deleteAllDownloads: 'Supprimer tous les téléchargements',
  allDownloadsClearedToast: 'Tous les téléchargements ont été effacés',
  systemPlaylistLabel: 'Playlist YouTube',
  personalPlaylistLabel: 'Playlist personnelle',
  ytAccountPlaylistLabel: 'Votre compte YouTube',
  emptyLocalHint:
    'Lisez vos fichiers MP3, WAV ou M4A stockés sur votre appareil',
  chooseAudioFiles: 'Choisir des fichiers audio',
  localTrackArtist: 'Fichier local',
  localTrackAlbum: 'Bibliothèque locale',
  localTrackPlays: 'Local',
  localTrackGenre: 'Audio',
  importedLocalToast: (n) => `${n} fichier(s) audio importé(s)`,
  play: 'Lecture',
  pause: 'Pause',
  next: 'Suivant',
  prev: 'Précédent',
  shuffle: 'Aléatoire',
  repeat: 'Répéter',
  like: 'Aimer le titre',
  unlike: 'Retirer des favoris',
  mute: 'Couper le son',
  unmute: 'Rétablir le son',
  fullScreen: 'Plein écran',
  minimizePlayer: 'Réduire le lecteur',
  playerTitleAria: (title) => `Lecteur plein écran : ${title}`,
  stageSong: 'Titre',
  stageVideo: 'Vidéo',
  stageVisualizer: 'Ondes',
  sleepTimer: 'Minuterie',
  sleepTimerTitle: 'Minuterie de mise en veille',
  sleepOff: 'Désactiver',
  sleepMinutes: (m) => `Dans ${m} min`,
  sleepActiveNote: (m) => `Arrêt automatique dans ${m} min`,
  sleepCanceledToast: 'Minuterie annulée',
  sleepSetToast: (m) => `Minuterie réglée sur ${m} minutes`,
  sleepAutoPausedToast: 'Lecture arrêtée par la minuterie',
  shareTrack: 'Partager le titre',
  sharePromptText: (title, artist) => `Écoutez "${title}" — ${artist}`,
  copiedLinkToast: 'Lien du titre copié',
  songVolume: 'Volume du titre',
  songVolumeAria: 'Régler le volume du titre',
  volumeMuted: 'Muet',
  volumeDecrease: 'Baisser le volume du titre',
  volumeIncrease: 'Monter le volume du titre',
  addToPlaylist: 'Ajouter à une playlist',
  tabUpNext: 'À suivre',
  tabLyrics: 'Paroles',
  tabRelated: 'Similaires',
  emptyQueue: 'La file d’attente est vide',
  loadingRelated: 'Chargement des titres similaires YouTube...',
  playNext: 'Lire ensuite',
  addToQueue: 'Ajouter à la file',
  startRadio: 'Lancer une radio similaire',
  addToLiked: 'Ajouter aux favoris',
  removeFromLiked: 'Retirer des favoris',
  saveInPlaylist: 'Enregistrer dans une playlist',
  newPlaylistShort: 'Nom de la playlist...',
  create: 'Créer',
  noPlaylistsYet:
    'Aucune playlist personnelle — créez-en une ci-dessus',
  alreadyAdded: 'Déjà ajoutée',
  add: 'Ajouter',
  close: 'Fermer',
  closePlaylist: 'Fermer la playlist',
  playShuffle: 'Aléatoire',
  deletePlaylist: 'Supprimer la playlist',
  emptyPlaylistHint:
    'Cette playlist est vide. Ajoutez des titres via le menu (⋮).',
  trackOptionsAria: (title) => `Options pour ${title}`,
  addedLikedToast: 'Ajouté aux titres favoris',
  removedLikedToast: 'Retiré des titres favoris',
  playNextToast: (title) => `"${title}" sera lu ensuite`,
  addedQueueToast: (title) => `"${title}" ajouté à la file d’attente`,
  startingRadioToast: (title) => `Lancement de la radio "${title}"...`,
  createdPlaylistToast: (title) => `Playlist "${title}" créée`,
  addedToPlaylistToast: 'Ajouté à la playlist',
  deletedPlaylistToast: 'Playlist supprimée',
  pwaBannerTitle: 'Installer l’application sur l’écran d’accueil',
  pwaBannerSub: 'Expérience autonome plein écran type application native (PWA)',
  pwaInstallBtn: 'Installer',
  pwaCompactBtn: 'Installer',
  pwaFullBtn: 'Installer sur le téléphone',
  pwaModalTitle: 'Installer Nagham (PWA)',
  pwaModalSub: 'Fonctionne comme une application autonome sur votre appareil',
  pwaGotIt: 'Compris',
  offlineBanner: 'Hors ligne — lecture des titres locaux',
  ytSignInShort: 'Compte YouTube',
  ytAccountTitle: 'Votre compte YouTube',
  ytAccountSub:
    'Accédez à vos playlists, vidéos aimées et abonnements YouTube',
  googleSignInLabel: 'Se connecter avec Google',
  googleReconnectLabel: 'Réactiver la session YouTube',
  ytConnectCardTitle: 'Connectez-vous pour ouvrir votre compte YouTube',
  ytConnectCardDesc:
    'Associez votre compte Google & YouTube pour afficher vos playlists personnelles, vos titres aimés et vos abonnements.',
  ytSessionExpiredHint:
    'Vous êtes connecté ; appuyez ci-dessous pour actualiser l’accès à votre chaîne YouTube.',
  ytAccountFeatures: [
    'Afficher le profil et la photo de votre chaîne YouTube',
    'Lire vos playlists personnelles YouTube',
    'Parcourir et écouter vos vidéos et musiques aimées',
    'Accéder rapidement à vos chaînes abonnées',
  ],
  ytSignedInToast: (name) => `Bienvenue, compte YouTube ouvert (${name})`,
  ytSignedOutToast: 'Déconnecté du compte YouTube',
  ytSignInErrorToast:
    'Échec de la connexion. Vérifiez que les fenêtres contextuelles sont autorisées.',
  ytSyncing: 'Synchronisation de votre compte YouTube...',
  ytRefresh: 'Actualiser YouTube',
  ytSignOut: 'Se déconnecter',
  ytOpenInLibrary: 'Voir dans ma bibliothèque',
  ytSubscribersLabel: 'abonnés',
  ytVideosLabel: 'vidéos',
  ytLikedSectionTitle: 'Titres aimés sur YouTube',
  ytLikedSectionEmpty: 'Aucune vidéo aimée trouvée sur votre compte.',
  ytPlaylistsSectionTitle: 'Mes playlists YouTube',
  ytPlaylistsSectionEmpty: 'Aucune playlist trouvée sur votre chaîne.',
  ytSubscriptionsTitle: 'Mes abonnements',
  ytSubscriptionsEmpty: 'Aucun abonnement disponible.',
  ytFromYourAccount: 'Depuis votre compte YouTube',
  ytLoadingPlaylistToast: 'Chargement des titres de la playlist YouTube...',
  ytNoChannelNote:
    'Connecté avec Google, mais aucune chaîne YouTube n’est encore créée pour ce compte.',
  ytApiNotEnabledError:
    'Connecté avec Google, mais YouTube Data API v3 n’est pas encore activée sur le projet Google Cloud (activez-la pour charger vos playlists privées et favoris).',
  ytInsufficientScopeError:
    'Autorisation YouTube non accordée. Appuyez sur « Réactiver la session YouTube » et cochez l’accès YouTube.',
  ytLinkedSuccessStatus: 'Compte YouTube associé avec succès',
  inspectChannel: 'Inspecter la chaîne du chanteur',
  inspectChannelShort: 'Chaîne artiste',
  loadingChannel: 'Analyse de la chaîne et chargement des titres...',
  verifiedArtist: 'Chaîne artiste officielle',
  channelTopSongs: 'Titres & vidéos de la chaîne',
  officialMusicReleases: 'Sorties officielles YouTube Music',
  channelBioTitle: 'À propos de la chaîne',
  openOnYouTube: 'Ouvrir sur YouTube',
  channelSearchHint: 'Inspectez la chaîne d’un artiste depuis son nom ou le menu d’un titre',
  channelInspectPlaceholder: 'Nom du chanteur ou de la chaîne YouTube à inspecter...',
  channelInspectBtn: 'Inspecter',
  channelNotFoundError: 'Chaîne introuvable pour cet artiste. Essayez un autre nom.',
  ytEmbedRestrictedToast: 'Cette vidéo ne peut pas être intégrée — passage au titre suivant',
  downloadTrack: 'Télécharger pour écouter hors-ligne',
  downloadingTrack: 'Téléchargement...',
  downloadedTrack: 'Téléchargé hors-ligne',
  downloadOfflineToast: (title) => `"${title}" téléchargé pour écoute hors-ligne`,
  removeOfflineToast: (title) => `Téléchargement retiré pour "${title}"`,
  offlineDownloadsTitle: 'Titres téléchargés',
  languageLabel: 'Langue',
};

const EN: Translations = {
  appName: 'Nagham',
  navHome: 'Home',
  navHomeFull: 'Home & Search',
  navExplore: 'Explore',
  navLibrary: 'Library',
  headerHomeSubtitle: 'Home · Live YouTube & YouTube Music Search',
  headerExploreSubtitle: 'Explore Genres & Playlists',
  headerLibrarySubtitle: 'Your Library & YouTube Account',
  importLocalAudio: 'Play local audio files',
  newPlaylist: 'New playlist',
  playlistsAndLibrary: 'Playlists & Library',
  similarRadio: 'Similar Radio',
  searchPlaceholder:
    'Search YouTube & YouTube Music together (song, artist, album)...',
  searchButton: 'Search',
  clearSearch: 'Clear search',
  resultsFor: (q) => `Results for "${q}"`,
  combinedSearchSub:
    'Combines official YouTube Music tracks and YouTube videos',
  playAll: 'Play All',
  closeSearch: 'Close',
  allCount: (n) => `All (${n})`,
  searchingWait: 'Searching YouTube & YouTube Music...',
  noSearchMatch: 'No matching results in this filter. Try another query.',
  noSearchToast: 'No matching results found on YouTube or YouTube Music',
  searchErrorToast: 'Could not reach search service right now',
  filterAll: 'All',
  filterArabic: 'Arabic Hits',
  filterClassics: 'Classics',
  filterRai: 'Raï & Pop',
  filterGlobal: 'Global',
  filterFocus: 'Focus & Lo-Fi',
  listenAgain: 'Listen Again',
  trendingOnYt: 'Trending on YouTube',
  directFromYt: 'Live from YouTube & YouTube Music',
  quickPicks: 'YouTube Quick Picks',
  instantPlaySub: 'Instant playback · Video or Audio-only modes',
  playList: 'Play List',
  curatedMixes: 'Fresh Curated Mixes',
  curatedMixesSub: 'Selected mixes of Arabic and global YouTube hits',
  tracksCount: (n) => `${n} tracks`,
  exploreHeading: 'Explore Artists & Genres',
  exploreSub:
    'Pick any artist or genre to open it in the unified Home search',
  globalCharts: 'Global YouTube Music Charts',
  libraryTitle: 'Your Library',
  librarySub: 'Your YouTube account, liked songs, playlists & local files',
  importAudioBtn: 'Import Audio',
  newPlaylistBtn: 'New Playlist',
  playlistNamePlaceholder: 'Enter new playlist name...',
  savePlaylist: 'Save Playlist',
  cancel: 'Cancel',
  tabLiked: (n) => `Liked (${n})`,
  tabPlaylists: (n) => `Playlists (${n})`,
  tabDownloads: (n) => `Downloads (${n})`,
  tabLocal: (n) => `Device Files (${n})`,
  tabYouTubeAccount: 'YouTube Account',
  emptyLikedHint: 'Tap the heart icon next to any song to save it here',
  emptyDownloadsHint:
    'No downloaded songs yet — tap the menu (⋮) on any track and select "Download for offline playback"',
  deleteAllDownloads: 'Clear all downloads',
  allDownloadsClearedToast: 'All downloaded tracks cleared',
  systemPlaylistLabel: 'YouTube Playlist',
  personalPlaylistLabel: 'Personal Playlist',
  ytAccountPlaylistLabel: 'From Your YouTube',
  emptyLocalHint: 'Play MP3, WAV, or M4A audio files saved on your device',
  chooseAudioFiles: 'Choose Audio Files',
  localTrackArtist: 'Device file',
  localTrackAlbum: 'Local Library',
  localTrackPlays: 'Local',
  localTrackGenre: 'Audio File',
  importedLocalToast: (n) => `Imported ${n} audio file(s) successfully`,
  play: 'Play',
  pause: 'Pause',
  next: 'Next',
  prev: 'Previous',
  shuffle: 'Toggle shuffle',
  repeat: 'Repeat',
  like: 'Like track',
  unlike: 'Unlike track',
  mute: 'Mute',
  unmute: 'Unmute',
  fullScreen: 'Full Screen',
  minimizePlayer: 'Minimize player',
  playerTitleAria: (title) => `Now playing: ${title}`,
  stageSong: 'Song',
  stageVideo: 'Video',
  stageVisualizer: 'Waves',
  sleepTimer: 'Sleep timer',
  sleepTimerTitle: 'Sleep Timer',
  sleepOff: 'Turn off timer',
  sleepMinutes: (m) => `In ${m} min`,
  sleepActiveNote: (m) => `Playback will stop automatically in ${m} min`,
  sleepCanceledToast: 'Sleep timer canceled',
  sleepSetToast: (m) => `Sleep timer set to ${m} minutes`,
  sleepAutoPausedToast: 'Playback stopped by sleep timer',
  shareTrack: 'Share track',
  sharePromptText: (title, artist) => `Listen to "${title}" — ${artist}`,
  copiedLinkToast: 'Song link copied',
  songVolume: 'Song Volume',
  songVolumeAria: 'Control song volume',
  volumeMuted: 'Muted',
  volumeDecrease: 'Decrease song volume',
  volumeIncrease: 'Increase song volume',
  addToPlaylist: 'Add to playlist',
  tabUpNext: 'Up Next',
  tabLyrics: 'Lyrics',
  tabRelated: 'Related',
  emptyQueue: 'Queue is empty',
  loadingRelated: 'Fetching similar tracks from YouTube...',
  playNext: 'Play next',
  addToQueue: 'Add to queue',
  startRadio: 'Start similar radio',
  addToLiked: 'Add to Liked Songs',
  removeFromLiked: 'Remove from Liked Songs',
  saveInPlaylist: 'Save to playlist',
  newPlaylistShort: 'New playlist name...',
  create: 'Create',
  noPlaylistsYet: 'No personal playlists yet — create one above',
  alreadyAdded: 'Added',
  add: 'Add',
  close: 'Close',
  closePlaylist: 'Close playlist',
  playShuffle: 'Shuffle',
  deletePlaylist: 'Delete playlist',
  emptyPlaylistHint:
    'This playlist is empty. Add tracks via the options menu (⋮).',
  trackOptionsAria: (title) => `Options for ${title}`,
  addedLikedToast: 'Added to Liked Songs',
  removedLikedToast: 'Removed from Liked Songs',
  playNextToast: (title) => `"${title}" will play next`,
  addedQueueToast: (title) => `Added "${title}" to queue`,
  startingRadioToast: (title) => `Starting "${title}" YouTube radio...`,
  createdPlaylistToast: (title) => `Created playlist "${title}"`,
  addedToPlaylistToast: 'Added to playlist',
  deletedPlaylistToast: 'Playlist deleted',
  pwaBannerTitle: 'Install App to Home Screen',
  pwaBannerSub: 'Standalone full-screen native-like experience (PWA)',
  pwaInstallBtn: 'Install App',
  pwaCompactBtn: 'Install',
  pwaFullBtn: 'Install App on Phone',
  pwaModalTitle: 'Install Nagham (PWA)',
  pwaModalSub: 'Runs as a standalone full-screen app on your device',
  pwaGotIt: 'Got it',
  offlineBanner: 'Offline mode — playing locally stored tracks',
  ytSignInShort: 'YouTube Login',
  ytAccountTitle: 'Your YouTube Account',
  ytAccountSub: 'Open your YouTube playlists, liked tracks & subscriptions',
  googleSignInLabel: 'Sign in with Google',
  googleReconnectLabel: 'Reconnect YouTube Session',
  ytConnectCardTitle: 'Sign in to open your YouTube account',
  ytConnectCardDesc:
    'Connect your Google & YouTube account to browse and play your personal YouTube playlists, liked videos, and subscriptions.',
  ytSessionExpiredHint:
    'You are signed in; tap below to refresh access to your YouTube channel data.',
  ytAccountFeatures: [
    'View your YouTube channel profile & avatar',
    'Stream your personal YouTube playlists',
    'Play your liked YouTube videos & songs',
    'Quickly explore your subscribed channels',
  ],
  ytSignedInToast: (name) => `Welcome, YouTube account opened (${name})`,
  ytSignedOutToast: 'Signed out of YouTube account',
  ytSignInErrorToast:
    'Could not complete sign in. Please allow popups and try again.',
  ytSyncing: 'Syncing your YouTube account...',
  ytRefresh: 'Refresh YouTube',
  ytSignOut: 'Sign out',
  ytOpenInLibrary: 'Open in Library',
  ytSubscribersLabel: 'subscribers',
  ytVideosLabel: 'videos',
  ytLikedSectionTitle: 'Liked on YouTube',
  ytLikedSectionEmpty: 'No liked videos visible on your account.',
  ytPlaylistsSectionTitle: 'My YouTube Playlists',
  ytPlaylistsSectionEmpty: 'No playlists found on your channel.',
  ytSubscriptionsTitle: 'My Subscriptions',
  ytSubscriptionsEmpty: 'No subscriptions available.',
  ytFromYourAccount: 'From Your YouTube Account',
  ytLoadingPlaylistToast: 'Loading playlist tracks from YouTube...',
  ytNoChannelNote:
    'Signed in with Google, but no YouTube channel was found on this account yet.',
  ytApiNotEnabledError:
    'Signed in with Google, but YouTube Data API v3 is not enabled yet on the Google Cloud project (enable it to load your private playlists and liked videos).',
  ytInsufficientScopeError:
    'YouTube permission was not granted. Tap "Reconnect YouTube Session" and approve YouTube read access.',
  ytLinkedSuccessStatus: 'Linked to YouTube successfully',
  inspectChannel: 'Inspect Singer Channel',
  inspectChannelShort: 'Artist Channel',
  loadingChannel: 'Inspecting artist channel & loading songs...',
  verifiedArtist: 'Verified Artist Channel',
  channelTopSongs: 'Channel Songs & Videos',
  officialMusicReleases: 'Official YouTube Music Releases',
  channelBioTitle: 'About Channel',
  openOnYouTube: 'Open on YouTube',
  channelSearchHint: 'Inspect any singer channel by name or from any track menu',
  channelInspectPlaceholder: 'Enter singer or YouTube channel name to inspect...',
  channelInspectBtn: 'Inspect',
  channelNotFoundError: 'Could not find a YouTube channel for this artist.',
  ytEmbedRestrictedToast: 'This video cannot be embedded — skipping to next track',
  downloadTrack: 'Download for offline playback',
  downloadingTrack: 'Downloading...',
  downloadedTrack: 'Downloaded offline',
  downloadOfflineToast: (title) => `Downloaded "${title}" for offline playback`,
  removeOfflineToast: (title) => `Removed offline download for "${title}"`,
  offlineDownloadsTitle: 'Offline Downloads',
  languageLabel: 'Language',
};

const DICTIONARIES: Record<AppLanguage, Translations> = {
  ar: AR,
  fr: FR,
  en: EN,
};

interface I18nContextValue {
  lang: AppLanguage;
  dir: 'rtl' | 'ltr';
  setLang: (lang: AppLanguage) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'fr',
  dir: 'ltr',
  setLang: () => undefined,
  t: FR,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY) as AppLanguage | null;
      if (saved === 'ar' || saved === 'fr' || saved === 'en') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'fr';
  });

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang, dir]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir,
      setLang,
      t: DICTIONARIES[lang],
    }),
    [lang, dir, setLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
