const D = {
  en: {
    tag: 'Industrial climbing for people with bad judgement', play: 'Start shift', cont: 'Back to work', quit: 'Quit to menu', restart: 'Restart job', settings: 'Settings', paused: 'Smoke break',
    sens: 'Mouse', vol: 'Sound', music: 'Music', gfx: 'Graphics', low: 'Low', mid: 'Medium', high: 'High', lang: 'Language', best: 'Best', locked: 'Coming later', coop: 'Co-op for 4 is planned. Solo demo for now.',
    lv_sunny: 'Sunny Street 9', lv_sunny_d: '48 m of brick. Wash 39 windows.', lv_giraffe: 'Hotel Giraffe', lv_giraffe_d: '74 m, wind, sunset. Blast the wall, then paint the mural.',
    m: 'm', strip: 'Strip', click: 'Click to grab the mouse',
    p_crate: 'Take the ropes', p_tie_main: 'Tie the WORKING rope here', p_tie_backup: 'Tie the BACKUP rope here', p_untie: 'Untie the rope', p_tug: 'Tug to test', p_throw: 'Throw the ropes over', p_throw1: 'Throw the rope over (no backup!)', p_pad: 'Lay the edge pad', p_clip: 'Clip in', p_go: 'Over the edge', p_skip: 'Nah, skip it', p_yolo: 'Climb over with no rope', p_lift: 'Lift to the roof', p_else: 'The ropes hang at another strip', p_pull: 'Pull the ropes up',
    s_ropes: 'Take the ropes from the crate', s_main: 'Tie the working rope to something solid', s_backup: 'Tie the backup rope to a second anchor', s_throw: 'Throw the ropes at a strip that needs work', s_pad: 'Protect the rope on the edge', s_clip: 'Clip into the ropes', s_go: 'Climb over the edge', s_work: 'Work your way down', s_lift: 'Take the lift back up', s_title: 'Before you go',
    t_solid: 'Solid as a rock', t_meh: 'It moved. A bit.', t_bad: 'It is basically decorative',
    k_fig8: 'Figure-eight on a bight', k_bowline: 'Bowline', k_clip: 'Thread the descender', k_trace: 'Hold the mouse and lead the rope along the line', k_pull: 'Hold to tighten, let go in the green', k_lock: 'Spin the sleeve shut: drag in circles', k_enough: 'Good enough', k_perfect: 'Textbook', k_good: 'Will hold', k_sloppy: 'Hmm. Sloppy', k_bad: 'Spaghetti', k_done: 'Continue', k_again: 'Redo', k_step: 'Step',
    c_down: 'down', c_up: 'up', c_side: 'sideways', c_jump: 'push off', c_fast: 'faster', c_look: 'look around', c_move: 'walk', c_run: 'run', c_hop: 'jump',
    tool_sponge: 'Soap', tool_squeegee: 'Squeegee', tool_jet: 'Pressure washer', tool_roller: 'Paint roller',
    h_soap: 'Soap it first', h_wash: 'Paint will not stick. Wash it first', h_block: 'Something is in the way. Push off with Space', h_far: 'Too far from the wall',
    e_creak: 'Something creaks...', e_switch: 'Working rope is gone! The backup caught you', e_fall: 'Oh no', e_done: 'clean', e_painted: 'painted', e_washed: 'washed', e_strip: 'Strip done', e_gust: 'Gust!',
    w_anchor: 'The {a} came along for the ride', w_knot: 'The knot untied itself', w_lock: 'You left the carabiner open', w_edge: 'The edge sawed through the rope', w_clip: 'The descender was threaded wrong', w_noclip: 'You were not clipped to anything', w_none: 'You were not clipped to anything', w_jump: 'You simply walked off', w_car: 'Look both ways',
    a_pipe: 'rusty pipe', a_antenna: 'antenna', a_vent: 'plastic vent', a_gnome: 'garden gnome', a_neon: 'old sign frame', a_chair: 'deckchair', a_beam: 'beam', a_ring: 'anchor block', a_post: 'post',
    fell: '{m} m down', nohurt: 'Not a scratch. The pavement is less lucky.',
    r_title: 'Job done', r_pay: 'Pay', r_time: 'Time', r_falls: 'Falls', r_next: 'Next job', r_menu: 'Menu', r_photo: 'Admire',
  },
  ru: {
    tag: 'Промальп для людей с сомнительным чувством опасности', play: 'На смену', cont: 'Дальше работать', quit: 'В меню', restart: 'Начать объект заново', settings: 'Настройки', paused: 'Перекур',
    sens: 'Мышь', vol: 'Звук', music: 'Музыка', gfx: 'Графика', low: 'Низкая', mid: 'Средняя', high: 'Высокая', lang: 'Язык', best: 'Рекорд', locked: 'Позже', coop: 'Кооп на четверых в планах. Пока соло-демка.',
    lv_sunny: 'Солнечная, 9', lv_sunny_d: '48 метров кирпича. Помыть 39 окон.', lv_giraffe: 'Отель «Жираф»', lv_giraffe_d: '74 метра, ветер, закат. Отмыть стену и закрасить мурал.',
    m: 'м', strip: 'Полоса', click: 'Кликни, чтобы захватить мышь',
    p_crate: 'Взять верёвки', p_tie_main: 'Привязать РАБОЧУЮ верёвку', p_tie_backup: 'Привязать СТРАХОВКУ', p_untie: 'Отвязать верёвку', p_tug: 'Подёргать', p_throw: 'Сбросить верёвки вниз', p_throw1: 'Сбросить верёвку (без страховки!)', p_pad: 'Постелить протектор на край', p_clip: 'Пристегнуться', p_go: 'За край', p_skip: 'Да ну, и так сойдёт', p_yolo: 'Перелезть без верёвки', p_lift: 'Лифт на крышу', p_else: 'Верёвки висят на другой полосе', p_pull: 'Вытянуть верёвки',
    s_ropes: 'Возьми верёвки из ящика', s_main: 'Привяжи рабочую верёвку к чему-то надёжному', s_backup: 'Привяжи страховку ко второй точке', s_throw: 'Сбрось верёвки там, где есть работа', s_pad: 'Защити верёвку на краю', s_clip: 'Пристегнись к верёвкам', s_go: 'Перелезай через край', s_work: 'Работай сверху вниз', s_lift: 'Поднимись на лифте', s_title: 'Перед спуском',
    t_solid: 'Стоит как вкопанное', t_meh: 'Шевельнулось. Чуть-чуть.', t_bad: 'Это скорее декорация',
    k_fig8: 'Восьмёрка с петлёй', k_bowline: 'Булинь', k_clip: 'Заправь спусковое устройство', k_trace: 'Зажми мышь и веди верёвку по линии', k_pull: 'Держи, чтобы затянуть. Отпусти в зелёной зоне', k_lock: 'Закрути муфту: веди мышь по кругу', k_enough: 'И так сойдёт', k_perfect: 'Как в учебнике', k_good: 'Выдержит', k_sloppy: 'Хм. Кривовато', k_bad: 'Спагетти', k_done: 'Дальше', k_again: 'Заново', k_step: 'Шаг',
    c_down: 'вниз', c_up: 'вверх', c_side: 'вбок', c_jump: 'оттолкнуться', c_fast: 'быстрее', c_look: 'осмотреться', c_move: 'идти', c_run: 'бег', c_hop: 'прыжок',
    tool_sponge: 'Пена', tool_squeegee: 'Сгон', tool_jet: 'Мойка', tool_roller: 'Валик',
    h_soap: 'Сначала намыль', h_wash: 'Краска не держится. Сначала отмой', h_block: 'Что-то мешает. Оттолкнись пробелом', h_far: 'Слишком далеко от стены',
    e_creak: 'Что-то скрипит...', e_switch: 'Рабочая верёвка всё! Поймала страховка', e_fall: 'Ой', e_done: 'чисто', e_painted: 'закрашено', e_washed: 'отмыто', e_strip: 'Полоса готова', e_gust: 'Порыв ветра!',
    w_anchor: '{a} полетел(а) вместе с тобой', w_knot: 'Узел развязался сам', w_lock: 'Карабин остался открытым', w_edge: 'Край перетёр верёвку', w_clip: 'Спусковое было заправлено криво', w_noclip: 'Ты ни к чему не пристегнулся', w_none: 'Ты ни к чему не пристегнулся', w_jump: 'Ты просто шагнул с крыши', w_car: 'Смотри по сторонам',
    a_pipe: 'Ржавая труба', a_antenna: 'Антенна', a_vent: 'Пластиковая вытяжка', a_gnome: 'Садовый гном', a_neon: 'Рама от вывески', a_chair: 'Шезлонг', a_beam: 'Балка', a_ring: 'Блок', a_post: 'Столб',
    fell: '{m} м вниз', nohurt: 'Ни царапины. Асфальту повезло меньше.',
    r_title: 'Объект сдан', r_pay: 'Оплата', r_time: 'Время', r_falls: 'Падений', r_next: 'Следующий объект', r_menu: 'Меню', r_photo: 'Полюбоваться',
  },
}
D.ru.w_anchor = '{a}: летит вниз вместе с тобой'
let cur = 'en'
export const langs = Object.keys(D)
export const setLang = (l) => { cur = D[l] ? l : 'en'; document.documentElement.lang = cur }
export const getLang = () => cur
export const t = (k, v) => { let s = D[cur][k] ?? D.en[k] ?? k; if (v) for (const n in v) s = s.replace(`{${n}}`, v[n]); return s }
export const missing = () => Object.keys(D.en).filter((k) => !(k in D.ru))
