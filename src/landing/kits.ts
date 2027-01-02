import { createCopyButton } from '../shared/dom';
import { mountClip } from './clip';
import { el, link, section } from './dom';

/** A ready set of components in a repository of its own. */
export interface Kit {
  /** Its page, `/<id>/`, and its clip, `media/kit-<id>`. */
  id: 'material' | 'fluid' | 'liquid';
  name: string;
  components?: number;
  cta?: string;
  about: string;
  repository: string;
  /** What puts it into an app, as in its README. Absent when there is no release tag yet. */
  add?: string;
  /** Install guide when the kit is not yet tagged for `blood pkg add ...@latest`. */
  installUrl?: string;
  says: string;
}

const CAPS = '--caps Clock,Env,Fs,Scheduler,Stdio --allow-ffi';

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
  liquid: {
    id: 'liquid',
    name: 'Liquid Glass',
    cta: 'Try the live gallery',
    about: 'Refractive glass, buttons that melt in one pass, and knobs that become lenses. Adapts from phone to desktop.',
    repository: 'https://github.com/StringNick/zrowui-liquid',
    installUrl: 'https://github.com/StringNick/zrowui-liquid/blob/main/INSTALL.md',
    says: 'Glass over a harbour at sunset turning to night. Three round buttons melt apart and start to play, and slider, switch and segmented knobs turn into clear lenses while held.',
  },
};

/** The command that adds a kit, or a link to its install guide when there is no release tag yet. */
export function addKit(k: Kit): HTMLElement {
  if (k.add) {
    const code = el('code', '', k.add);
    code.tabIndex = 0;
    const copy = createCopyButton(k.add);
    copy.setAttribute('aria-label', `Copy the command that adds ${k.name}`);
    return el('div', 'command kit-add', code, copy);
  }
  const note = el('span', 'kit-install-note', 'No release tag yet');
  note.title = 'No release tag yet — pinned to zrowui.';
  const guide = link(k.installUrl ?? k.repository, 'INSTALL.md', 'kit-install-link');
  guide.setAttribute('aria-label', `Install guide (INSTALL.md) for ${k.name}`);
  return el('div', 'command kit-add kit-add-guide', note, guide);
}

function card(k: Kit): HTMLElement {
  const ctaLabel = k.cta ?? `Try all ${k.components} components`;
  return el(
    'article',
    `kit kit-${k.id}`,
    mountClip({ name: `kit-${k.id}`, width: 1160, height: 896, says: k.says }),
    el(
      'div',
      'kit-body',
      el('h3', '', k.name),
      el('p', '', k.about),
      el('div', 'kit-ways', link(`./${k.id}/`, ctaLabel, 'btn-primary'), link(k.repository, 'Source on GitHub', 'kit-source')),
      addKit(k),
    ),
  );
}

export function buildKits(): HTMLElement {
  return section(
    'kits',
    'Take a ready kit',
    el('p', 'part-lead', 'You do not have to draw a button first. Three whole design systems are written for zrowui, free and open. Pick one and build from finished components.'),
    el('div', 'kits', card(KITS.material), card(KITS.fluid), card(KITS.liquid)),
    el(
      'p',
      'fine',
      'All three are independent implementations. Material Design is by Google, ',
      link('https://www.fluidfunctionalism.com', 'Fluid Functionalism'),
      ' is by Micka Touillaud, and “Liquid Glass” is Apple’s name for its material. None of them made or approved these kits.',
    ),
  );
}
