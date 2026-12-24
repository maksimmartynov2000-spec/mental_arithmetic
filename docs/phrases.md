# Фразы «Устного счёта» на семи языках

Собрано из `index.html` командой `node tools/phrases.js` — руками не править. `{app}` — название приложения («Устный счёт», не переводится),
остальное в `{…}` подставляет приложение. Варианты по числу: `one` — 1, `few` — 2–4, `many` — 5–20 (по-русски), `other` — остальное.
Обращение: русский — «вы», немецкий — du, французский — tu, испанский — tú, китайский — 你.

## Запись примеров

| Запись | Умножение | Деление | Пример |
|---|---|---|---|
| Русский | · | : | 7 · 6 = 42, 84 : 4 = 21 |
| English (UK) | × | ÷ | 7 × 6 = 42, 84 ÷ 4 = 21 |
| English (US) | × | ÷ | 7 × 6 = 42, 84 ÷ 4 = 21 |
| Deutsch | · | : | 7 · 6 = 42, 84 : 4 = 21 |
| Français | × | ÷ | 7 × 6 = 42, 84 ÷ 4 = 21 |
| Español | · | : | 7 · 6 = 42, 84 : 4 = 21 |
| 中文 | × | ÷ | 7 × 6 = 42, 84 ÷ 4 = 21 |

## Фразы

| Ключ | Русский | English (UK) | English (US) | Deutsch | Français | Español | 中文 |
|---|---|---|---|---|---|---|---|
| `splashLoading` | {app} — загрузка | {app} — loading | {app} — loading | {app} wird geladen | {app}&nbsp;: chargement | {app}: cargando | {app} 正在加载 |
| `splashTap` | Коснитесь, чтобы начать | Tap to start | Tap to start | Zum Starten tippen | Touche l’écran pour commencer | Toca para empezar | 轻触屏幕开始 |
| `pickLang` | Выберите языки | Choose your languages | Choose your languages | Wähle deine Sprachen | Choisis tes langues | Elige tus idiomas | 选择语言 |
| `uiLang` | Язык интерфейса | App language | App language | Sprache der App | Langue de l’appli | Idioma de la aplicación | 界面语言 |
| `uiNote` | Кнопки, подсказки и объяснения | Buttons, hints and explanations | Buttons, hints and explanations | Tasten, Tipps und Erklärungen | Boutons, indices et explications | Botones, pistas y explicaciones | 按钮、提示和讲解 |
| `close` | Готово | Done | Done | Fertig | OK | Listo | 完成 |
| `back` | Назад | Back | Back | Zurück | Retour | Atrás | 返回 |
| `later` | Позже | Later | Later | Später | Plus tard | Más tarde | 以后再说 |
| `goOn` | Дальше | Next | Next | Weiter | Suivant | Siguiente | 下一步 |
| `install` | Установить | Install | Install | Installieren | Installer | Instalar | 安装 |
| `installRow` | Установить на экран | Add to your screen | Add to your screen | Als App hinzufügen | Ajouter à l’écran | Añadir a la pantalla | 添加到屏幕 |
| `installed` | Уже установлено | Already installed | Already installed | Schon installiert | Déjà installée | Ya está instalada | 已安装 |
| `instTitle` | Добавьте {app} на экран | Add {app} to your screen | Add {app} to your screen | {app} als App hinzufügen | Ajoute {app} à ton écran | Añade {app} a tu pantalla | 把 {app} 添加到屏幕 |
| `instWhy` | Приложение будет открываться одним касанием, даже без интернета. | It will open with one tap, even without the internet. | It will open with one tap, even without the internet. | Dann öffnest du die App mit einem Tippen, auch ohne Internet. | L’appli s’ouvrira d’un seul geste, même sans Internet. | Se abrirá con un toque, incluso sin internet. | 以后点一下就能打开，没有网络也能用。 |
| `instInApp` | Страница открыта внутри другого приложения, отсюда установить нельзя. | This page is open inside another app, so you can’t install it from here. | This page is open inside another app, so you can’t install it from here. | Diese Seite ist in einer anderen App geöffnet. Von hier aus kannst du sie nicht installieren. | Cette page est ouverte dans une autre application. On ne peut pas l’installer d’ici. | Esta página está abierta dentro de otra aplicación y desde aquí no se puede instalar. | 这个页面是在另一个应用里打开的，在这里无法安装。 |
| `inApp1` | Откройте меню [dots] и выберите пункт «Открыть в браузере» или «Открыть в Safari». Название зависит от приложения. | Open the [dots] menu and choose “Open in browser” or “Open in Safari”. The wording depends on the app. | Open the [dots] menu and choose “Open in browser” or “Open in Safari”. The wording depends on the app. | Öffne das Menü [dots] und wähle „Im Browser öffnen“ oder „In Safari öffnen“. Der Name hängt von der App ab. | Ouvre le menu [dots] et choisis «&nbsp;Ouvrir dans le navigateur&nbsp;» ou «&nbsp;Ouvrir dans Safari&nbsp;». Le nom dépend de l’application. | Abre el menú [dots] y elige «Abrir en el navegador» o «Abrir en Safari». El nombre depende de la aplicación. | 打开 [dots] 菜单，选择“在浏览器中打开”或“在 Safari 中打开”。不同应用的名称可能不一样。 |
| `inApp2` | Или скопируйте ссылку и вставьте её в браузер. | Or copy the link and paste it into your browser. | Or copy the link and paste it into your browser. | Oder kopiere den Link und füge ihn im Browser ein. | Ou copie le lien et colle-le dans ton navigateur. | O copia el enlace y pégalo en el navegador. | 也可以复制链接，粘贴到浏览器里打开。 |
| `copyLink` | Скопировать ссылку | Copy link | Copy link | Link kopieren | Copier le lien | Copiar enlace | 复制链接 |
| `linkCopied` | Скопировано | Copied | Copied | Kopiert | Copié | Copiado | 已复制 |
| `inApp3` | Дальше приложение подскажет, что делать. | The app will then show you what to do. | The app will then show you what to do. | Danach zeigt dir die App, wie es weitergeht. | L’appli te dira ensuite quoi faire. | Después, la aplicación te dirá qué hacer. | 接下来按照应用的提示操作就可以了。 |
| `openSafari` | Откройте эту страницу в Safari. | Open this page in Safari. | Open this page in Safari. | Öffne diese Seite in Safari. | Ouvre cette page dans Safari. | Abre esta página en Safari. | 请用 Safari 浏览器打开这个页面。 |
| `openChrome` | Откройте эту страницу в Chrome. | Open this page in Chrome. | Open this page in Chrome. | Öffne diese Seite in Chrome. | Ouvre cette page dans Chrome. | Abre esta página en Chrome. | 请用 Chrome 打开这个页面。 |
| `openChromeEdge` | Откройте эту страницу в Chrome или Edge. | Open this page in Chrome or Edge. | Open this page in Chrome or Edge. | Öffne diese Seite in Chrome oder Edge. | Ouvre cette page dans Chrome ou Edge. | Abre esta página en Chrome o Edge. | 请用 Chrome 或 Edge 打开这个页面。 |
| `ios1` | Нажмите [dots], затем &lt;b&gt;Поделиться&lt;/b&gt; [share]. Если [share] видно сразу, нажмите его. | Tap [dots], then tap &lt;b&gt;Share&lt;/b&gt; [share]. If you can already see [share], tap it. | Tap [dots], then tap &lt;b&gt;Share&lt;/b&gt; [share]. If you can already see [share], tap it. | Tippe auf [dots] und dann auf &lt;b&gt;Teilen&lt;/b&gt; [share]. Wenn du [share] schon siehst, tippe direkt darauf. | Touche [dots], puis &lt;b&gt;Partager&lt;/b&gt; [share]. Si tu vois déjà [share], touche-le. | Toca [dots] y luego &lt;b&gt;Compartir&lt;/b&gt; [share]. Si ya ves [share], tócalo. | 轻点 [dots]，然后轻点&lt;b&gt;共享&lt;/b&gt; [share]。如果已经看到 [share]，直接轻点它。 |
| `ios2` | Прокрутите список вниз и выберите &lt;b&gt;На экран «Домой»&lt;/b&gt; [plus]. | Scroll down the list and tap &lt;b&gt;Add to Home Screen&lt;/b&gt; [plus]. | Scroll down the list and tap &lt;b&gt;Add to Home Screen&lt;/b&gt; [plus]. | Scrolle in der Liste nach unten und tippe auf &lt;b&gt;Zu Home-Bildschirm hinzufügen&lt;/b&gt; [plus]. | Fais défiler la liste et touche &lt;b&gt;Sur l’écran d’accueil&lt;/b&gt; [plus]. | Baja por la lista y toca &lt;b&gt;Añadir a pantalla de inicio&lt;/b&gt; [plus]. | 向下滚动列表，轻点&lt;b&gt;添加到主屏幕&lt;/b&gt; [plus]。 |
| `ios3` | Включите &lt;b&gt;Открыть как веб-приложение&lt;/b&gt; и нажмите &lt;b&gt;Добавить&lt;/b&gt;. | Turn on &lt;b&gt;Open as Web App&lt;/b&gt; and tap &lt;b&gt;Add&lt;/b&gt;. | Turn on &lt;b&gt;Open as Web App&lt;/b&gt; and tap &lt;b&gt;Add&lt;/b&gt;. | Aktiviere &lt;b&gt;Als Web-App öffnen&lt;/b&gt; und tippe auf &lt;b&gt;Hinzufügen&lt;/b&gt;. | Active &lt;b&gt;Ouvrir comme app web&lt;/b&gt; et touche &lt;b&gt;Ajouter&lt;/b&gt;. | Activa &lt;b&gt;Abrir como app web&lt;/b&gt; y toca &lt;b&gt;Añadir&lt;/b&gt;. | 打开&lt;b&gt;作为网页 App 打开&lt;/b&gt;，然后轻点&lt;b&gt;添加&lt;/b&gt;。 |
| `ipad1` | Нажмите [share] вверху экрана, затем &lt;b&gt;Показать больше&lt;/b&gt;. | Tap [share] at the top of the screen, then tap &lt;b&gt;View More&lt;/b&gt;. | Tap [share] at the top of the screen, then tap &lt;b&gt;View More&lt;/b&gt;. | Tippe oben auf [share] und dann auf &lt;b&gt;Mehr anzeigen&lt;/b&gt;. | Touche [share] en haut de l’écran, puis &lt;b&gt;En voir plus&lt;/b&gt;. | Toca [share] en la parte superior y luego &lt;b&gt;Ver más&lt;/b&gt;. | 轻点屏幕顶部的 [share]，然后轻点&lt;b&gt;查看更多&lt;/b&gt;。 |
| `ipad2` | Выберите &lt;b&gt;На экран «Домой»&lt;/b&gt; [plus]. | Tap &lt;b&gt;Add to Home Screen&lt;/b&gt; [plus]. | Tap &lt;b&gt;Add to Home Screen&lt;/b&gt; [plus]. | Tippe auf &lt;b&gt;Zum Home-Bildschirm&lt;/b&gt; [plus]. | Touche &lt;b&gt;Sur l’écran d’accueil&lt;/b&gt; [plus]. | Toca &lt;b&gt;Añadir a pantalla de inicio&lt;/b&gt; [plus]. | 轻点&lt;b&gt;添加到主屏幕&lt;/b&gt; [plus]。 |
| `and1` | Нажмите [dotsv] справа от адресной строки. | Tap [dotsv] to the right of the address bar. | Tap [dotsv] to the right of the address bar. | Tippe rechts neben der Adressleiste auf [dotsv]. | Touche [dotsv] à droite de la barre d’adresse. | Toca [dotsv] a la derecha de la barra de direcciones. | 点按地址栏右侧的 [dotsv]。 |
| `and2` | Выберите &lt;b&gt;Установить и создать ярлык&lt;/b&gt;, затем &lt;b&gt;Установить&lt;/b&gt;. | Tap &lt;b&gt;Install and create shortcut&lt;/b&gt;, then &lt;b&gt;Install&lt;/b&gt;. | Tap &lt;b&gt;Install and create shortcut&lt;/b&gt;, then &lt;b&gt;Install&lt;/b&gt;. | Tippe auf &lt;b&gt;Installieren und Verknüpfung erstellen&lt;/b&gt; und dann auf &lt;b&gt;Installieren&lt;/b&gt;. | Touche &lt;b&gt;Installer et créer un raccourci&lt;/b&gt;, puis &lt;b&gt;Installer&lt;/b&gt;. | Toca &lt;b&gt;Instalar y crear acceso directo&lt;/b&gt; y luego &lt;b&gt;Instalar&lt;/b&gt;. | 点按&lt;b&gt;安装并创建快捷方式&lt;/b&gt;，然后点按&lt;b&gt;安装&lt;/b&gt;。 |
| `and3` | Следуйте инструкциям на экране. | Follow the on-screen instructions. | Follow the on-screen instructions. | Folge der Anleitung auf dem Bildschirm. | Suis les instructions à l’écran. | Sigue las instrucciones de la pantalla. | 按照屏幕上的说明操作。 |
| `chr1` | Нажмите [dotsv] в правом верхнем углу. | Click [dotsv] at the top right. | Click [dotsv] at the top right. | Klicke rechts oben auf [dotsv]. | Clique sur [dotsv] en haut à droite. | Haz clic en [dotsv] arriba a la derecha. | 点击右上角的 [dotsv]。 |
| `chr2` | Выберите &lt;b&gt;Транслировать, сохранить, поделиться&lt;/b&gt;, затем &lt;b&gt;Установить страницу как приложение&lt;/b&gt;. | Choose &lt;b&gt;Cast, save and share&lt;/b&gt;, then &lt;b&gt;Install page as app…&lt;/b&gt; | Choose &lt;b&gt;Cast, save, and share&lt;/b&gt;, then &lt;b&gt;Install page as app…&lt;/b&gt; | Wähle &lt;b&gt;Streamen, speichern und teilen&lt;/b&gt; und dann &lt;b&gt;Seite als App installieren…&lt;/b&gt; | Choisis &lt;b&gt;Caster, enregistrer et partager&lt;/b&gt;, puis &lt;b&gt;Installer la page en tant qu’appli&lt;/b&gt;. | Elige &lt;b&gt;Enviar, guardar y compartir&lt;/b&gt; y luego &lt;b&gt;Instalar página como aplicación…&lt;/b&gt; | 选择&lt;b&gt;投放、保存和分享&lt;/b&gt;，然后选择&lt;b&gt;将网页安装为应用…&lt;/b&gt; |
| `edg1` | Нажмите [dots] &lt;b&gt;Параметры и многое другое&lt;/b&gt; в верхнем углу. | Click [dots] &lt;b&gt;Settings and more&lt;/b&gt; in the top corner. | Click [dots] &lt;b&gt;Settings and more&lt;/b&gt; in the top corner. | Klicke oben in der Ecke auf [dots] &lt;b&gt;Einstellungen und mehr&lt;/b&gt;. | Clique sur [dots] &lt;b&gt;Paramètres et plus encore&lt;/b&gt; dans le coin supérieur. | Haz clic en [dots] &lt;b&gt;Configuración y más&lt;/b&gt; en la esquina superior. | 点击顶部角落的 [dots] &lt;b&gt;设置和更多&lt;/b&gt;。 |
| `edg2` | Выберите &lt;b&gt;Другие инструменты&lt;/b&gt;, затем &lt;b&gt;Приложения&lt;/b&gt;, затем &lt;b&gt;Установите этот сайт как приложение&lt;/b&gt;. | Choose &lt;b&gt;More tools&lt;/b&gt;, then &lt;b&gt;Apps&lt;/b&gt;, then &lt;b&gt;Install this site as an app&lt;/b&gt;. | Choose &lt;b&gt;More tools&lt;/b&gt;, then &lt;b&gt;Apps&lt;/b&gt;, then &lt;b&gt;Install this site as an app&lt;/b&gt;. | Wähle &lt;b&gt;Weitere Tools&lt;/b&gt;, dann &lt;b&gt;Apps&lt;/b&gt; und dann &lt;b&gt;Installieren Sie diese Website als App&lt;/b&gt;. | Choisis &lt;b&gt;Autres outils&lt;/b&gt;, puis &lt;b&gt;Apps&lt;/b&gt;, puis &lt;b&gt;Installez ce site en tant qu’application&lt;/b&gt;. | Elige &lt;b&gt;Más herramientas&lt;/b&gt;, luego &lt;b&gt;Aplicaciones&lt;/b&gt; y luego &lt;b&gt;Instala este sitio como una aplicación&lt;/b&gt;. | 依次选择&lt;b&gt;更多工具&lt;/b&gt;、&lt;b&gt;应用程序&lt;/b&gt;、&lt;b&gt;将此站点安装为应用&lt;/b&gt;。 |
| `mac1` | В строке меню выберите &lt;b&gt;Файл&lt;/b&gt;, затем &lt;b&gt;Добавить в Dock&lt;/b&gt;. | In the menu bar, choose &lt;b&gt;File&lt;/b&gt;, then &lt;b&gt;Add to Dock&lt;/b&gt;. | In the menu bar, choose &lt;b&gt;File&lt;/b&gt;, then &lt;b&gt;Add to Dock&lt;/b&gt;. | Wähle in der Menüleiste &lt;b&gt;Ablage&lt;/b&gt; und dann &lt;b&gt;Zum Dock hinzufügen&lt;/b&gt;. | Dans la barre des menus, choisis &lt;b&gt;Fichier&lt;/b&gt;, puis &lt;b&gt;Ajouter au Dock&lt;/b&gt;. | En la barra de menús, elige &lt;b&gt;Archivo&lt;/b&gt; y luego &lt;b&gt;Añadir al Dock&lt;/b&gt;. | 在菜单栏中选取&lt;b&gt;文件&lt;/b&gt;，然后选取&lt;b&gt;添加到程序坞&lt;/b&gt;。 |
| `mac2` | Нажмите &lt;b&gt;Добавить&lt;/b&gt;. | Click &lt;b&gt;Add&lt;/b&gt;. | Click &lt;b&gt;Add&lt;/b&gt;. | Klicke auf &lt;b&gt;Hinzufügen&lt;/b&gt;. | Clique sur &lt;b&gt;Ajouter&lt;/b&gt;. | Haz clic en &lt;b&gt;Añadir&lt;/b&gt;. | 点按&lt;b&gt;添加&lt;/b&gt;。 |
| `macNote` | Нужна macOS Sonoma 14 или новее. | You need macOS Sonoma 14 or later. | You need macOS Sonoma 14 or later. | Dafür brauchst du macOS Sonoma 14 oder neuer. | Il faut macOS Sonoma 14 ou une version plus récente. | Necesitas macOS Sonoma 14 o posterior. | 需要 macOS Sonoma 14 或更高版本。 |
| `appName` | Устный счёт | Mental Maths | Mental Math | Kopfrechnen | Calcul mental | Cálculo mental | 心算 |
| `homeName` | Счёт | Mental Maths | Mental Math | Kopfrechnen | Calcul mental | Cálculo mental | 心算 |
| `docTitle` | {app} · тренажёр | {app} | {app} | {app} | {app} | {app} | {app} |
| `splashSub` | Считаем в уме — с объяснением | No pen or paper, with explanations | No pen or paper, with explanations | Ohne Stift und Papier – mit Erklärung | Sans crayon ni papier, avec des explications | Sin lápiz ni papel, con explicaciones | 不用纸笔，讲清道理 |
| `hist` | История | History | History | Verlauf | Historique | Historial | 历史记录 |
| `lenCap` | Примеров в карточке | Questions per card | Problems per card | Aufgaben pro Karte | Calculs par carte | Operaciones por tarjeta | 每张卡的题数 |
| `version` | Версия | Version | Version | Version | Version | Versión | 版本 |
| `langBtn` | Языки | Languages | Languages | Sprachen | Langues | Idiomas | 语言 |
| `quit` | Выйти | Quit | Quit | Beenden | Quitter | Salir | 退出 |
| `del` | Стереть | Delete | Delete | Löschen | Effacer | Borrar | 删除 |
| `go` | Дальше | Next | Next | Weiter | Suivant | Siguiente | 下一题 |
| `tMix` | Смешанные | Mixed | Mixed | Gemischt | Mélange | Mezcladas | 混合 |
| `tAdd` | Сложение | Addition | Addition | Addition | Addition | Suma | 加法 |
| `tSub` | Вычитание | Subtraction | Subtraction | Subtraktion | Soustraction | Resta | 减法 |
| `tMul` | Умножение | Multiplication | Multiplication | Multiplikation | Multiplication | Multiplicación | 乘法 |
| `tDiv` | Деление | Division | Division | Division | Division | División | 除法 |
| `rec` | рекорд | best | best | Rekord | record | récord | 最好成绩 |
| `time` | Время | Time | Time | Zeit | Temps | Tiempo | 用时 |
| `right` | Верно | Correct | Correct | Richtig | Justes | Aciertos | 答对 |
| `avg` | Среднее время за верный пример | Average time per correct answer | Average time per correct answer | Zeit pro richtige Aufgabe | Temps moyen par bonne réponse | Tiempo medio por acierto | 答对一题的平均用时 |
| `sec` | {v} с | {v} s | {v} s | {v} s | {v} s | {v} s | {v} 秒 |
| `count` | one: {n} пример&lt;br&gt;few: {n} примера&lt;br&gt;many: {n} примеров | one: {n} question&lt;br&gt;other: {n} questions | one: {n} problem&lt;br&gt;other: {n} problems | one: {n} Aufgabe&lt;br&gt;other: {n} Aufgaben | one: {n} calcul&lt;br&gt;other: {n} calculs | one: {n} operación&lt;br&gt;other: {n} operaciones | other: {n} 道题 |
| `newRec` | Новый рекорд! | New personal best! | New personal best! | Neuer Rekord! | Nouveau record&#8239;! | ¡Nuevo récord! | 新的最好成绩！ |
| `was` | Было {r} | Before: {r} | Before: {r} | Vorher: {r} | Avant&nbsp;: {r} | Antes: {r} | 之前：{r} |
| `recIs` | Рекорд: {r} | Personal best: {r} | Personal best: {r} | Rekord: {r} | Record&nbsp;: {r} | Récord: {r} | 最好成绩：{r} |
| `fromHist` | Карточка из истории | Card from your history | Card from your history | Karte aus dem Verlauf | Carte de ton historique | Tarjeta de tu historial | 历史记录中的卡 |
| `toHome` | К выбору | Menu | Menu | Zur Auswahl | Menu | Al menú | 返回选择 |
| `toHist` | К истории | History | History | Zum Verlauf | Historique | Al historial | 返回历史记录 |
| `again` | Ещё раз | Try again | Try again | Noch mal | Recommencer | Otra vez | 再来一次 |
| `noItems` | Примеры этой карточки не сохранились | The questions on this card weren’t saved | The problems on this card weren’t saved | Die Aufgaben dieser Karte wurden nicht gespeichert | Les calculs de cette carte n’ont pas été enregistrés | Las operaciones de esta tarjeta no se guardaron | 这张卡的题目没有保存 |
| `allTab` | Все примеры · {n} | All · {n} | All · {n} | Alle · {n} | Tous · {n} | Todas · {n} | 全部 · {n} |
| `errTab` | Ошибки · {n} | Mistakes · {n} | Mistakes · {n} | Fehler · {n} | Erreurs · {n} | Errores · {n} | 错题 · {n} |
| `clean` | Без ошибок | No mistakes | No mistakes | Keine Fehler | Aucune erreur | Sin errores | 全部答对 |
| `histSub` | Последние 100 карточек · нажмите, чтобы открыть | Last 100 cards · tap one to open it | Last 100 cards · tap one to open it | Letzte 100 Karten · zum Öffnen antippen | 100 dernières cartes · touche une carte pour l’ouvrir | Últimas 100 tarjetas · toca una para abrirla | 最近 100 张卡 · 点一下打开 |
| `empty` | Пока пусто | Nothing here yet | Nothing here yet | Noch nichts da | Rien pour l’instant | Todavía no hay nada | 还没有记录 |
| `perRight` | {v} за верный | {v} per correct answer | {v} per correct answer | {v} pro richtige | {v} par bonne réponse | {v} por acierto | 答对一题 {v} |
| `today` | сегодня, {t} | today, {t} | today, {t} | heute, {t} | aujourd’hui, {t} | hoy, {t} | 今天 {t} |
| `yesterday` | вчера, {t} | yesterday, {t} | yesterday, {t} | gestern, {t} | hier, {t} | ayer, {t} | 昨天 {t} |
| `day` | {d}, {t} | {d}, {t} | {d}, {t} | {d}, {t} | {d}, {t} | {d}, {t} | {d} {t} |
| `clearBtn` | Очистить историю и рекорды | Clear history and best scores | Clear history and best scores | Verlauf und Rekorde löschen | Effacer l’historique et les records | Borrar el historial y los récords | 清除历史记录和最好成绩 |
| `quitT` | Прервать карточку? | Stop this card? | Stop this card? | Karte abbrechen? | Arrêter cette carte&#8239;? | ¿Dejar esta tarjeta? | 要停止这张卡吗？ |
| `quitX` | Результат не сохранится. | Your result won’t be saved. | Your result won’t be saved. | Das Ergebnis wird nicht gespeichert. | Le résultat ne sera pas enregistré. | El resultado no se guardará. | 这次的结果不会保存。 |
| `cont` | Продолжить | Carry on | Keep going | Weitermachen | Continuer | Seguir | 继续 |
| `clearT` | Очистить всё? | Clear everything? | Clear everything? | Alles löschen? | Tout effacer&#8239;? | ¿Borrar todo? | 全部清除吗？ |
| `clearX` | История и рекорды удалятся с этого устройства. | Your history and best scores will be deleted from this device. | Your history and best scores will be deleted from this device. | Verlauf und Rekorde werden von diesem Gerät gelöscht. | L’historique et les records seront effacés de cet appareil. | El historial y los récords se borrarán de este dispositivo. | 历史记录和最好成绩将从这台设备上删除。 |
| `cancel` | Отмена | Cancel | Cancel | Abbrechen | Annuler | Cancelar | 取消 |
| `clear` | Очистить | Clear | Clear | Löschen | Effacer | Borrar | 清除 |
| `signLang` | Запись примеров | Maths signs | Math signs | Rechenzeichen | Signes de calcul | Signos de las operaciones | 运算符号 |
| `signNote` | Знаки умножения и деления — как принято в стране | Multiplication and division signs, as used in each country | Multiplication and division signs, as used in each country | Mal- und Geteiltzeichen – wie im jeweiligen Land üblich | Signes de la multiplication et de la division, comme dans chaque pays | Signos de multiplicar y dividir, como en cada país | 乘号和除号按各国的习惯书写 |
