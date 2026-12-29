import { createCopyButton } from '../shared/dom';
import { mountClip } from './clip';
import { el, link, section } from './dom';

/** A ready set of components in a repository of its own. */
export interface Kit {
  /** Its page, `/<id>/`, and its clip, `media/kit-<id>`. */
  id: 'material' | 'fluid';
  name: string;
  components: number;
  about: string;
  repository: string;
  /** What puts it into an app, as in its README. */
  add: string;
  says: string;
}

const CAPS = '--caps Clock,Env,Fs,Random,Scheduler,Stdio --allow-ffi';

export const KITS: Record<Kit['id'], Kit> = {
  material: {
    id: 'material',
    name: 'Material 3',
    components: 38,
    about: 'Buttons, sheets, pickers and navigation with the shapes, the colours and the motion of Material Components for Android.',
    repository: 'https://github.com/StringNick/zrowui-material',
    add: `blood pkg add github:StringNick/zrowui-material@latest --name zrowui_material --path pkg/material ${CAPS}`,
    says: 'A lamp and a song in Material 3. A finger dims the lamp, plays the song and likes it, and the theme turns from dark to light and back.',
  },
  fluid: {
    id: 'fluid',
    name: 'Fluid Functionalism',
    components: 59,
    about: 'Tables, calendars, menus and a whole chat. One highlight glides from row to row, and everything settles on springs.',
    repository: 'https://github.com/StringNick/zrowui-fluidkit',
    add: `blood pkg add github:StringNick/zrowui-fluidkit@latest --name zrowui_fluidkit --path pkg/fluidkit ${CAPS}`,
    says: 'A list of files, a calendar and a player. The highlight glides along the list, a day is picked and the volume goes down, then the theme turns dark.',
  },
};

/** The command that adds a kit, on one line that can be scrolled, and a button that copies it. */
export function addKit(k: Kit): HTMLElement {
  const code = el('code', '', k.add);
  code.tabIndex = 0;
  const copy = createCopyButton(k.add);
  copy.setAttribute('aria-label', `Copy the command that adds ${k.name}`);
  return el('div', 'command kit-add', code, copy);
}

function card(k: Kit): HTMLElement {
  return el(
    'article',
    `kit kit-${k.id}`,
    mountClip({ name: `kit-${k.id}`, width: 1160, height: 896, says: k.says }),
    el('h3', '', k.name),
    el('p', '', k.about),
    el('div', 'kit-ways', link(`./${k.id}/`, `Try all ${k.components} components`, 'btn-primary'), link(k.repository, 'Source on GitHub', 'kit-source')),
    addKit(k),
  );
}

export function buildKits(): HTMLElement {
  return section(
    'kits',
    'Take a ready kit',
    el('p', 'part-lead', 'You do not have to draw a button first. Two whole design systems are written for zrowui, free and open. Add one to your app with a command and build from finished components.'),
    el('div', 'kits', card(KITS.material), card(KITS.fluid)),
    el(
      'p',
      'fine',
      'Both are independent ports. Material Design is by Google, ',
      link('https://www.fluidfunctionalism.com', 'Fluid Functionalism'),
      ' is by Micka Touillaud. They did not make or approve them.',
    ),
  );
}
