// Guides, and the pages of the reference that are not packages.
import { el, link } from '../landing/dom';
import { feel } from '../audio/feel';
import { CLI_COMMANDS, INSTALL, TARGET_ROWS } from '../landing/data';
import { markdown, prose, shell, sourceLink } from './code';
import { COMMAND_GROUPS, pageInfo } from './content';
import type { Page } from './page';
import { href } from './route';
import type { DocCommand, DocEntry, DocGuide } from './types';

/** A guide that is new in docs.json has no line of ours yet. Of its description only what is for a reader. */
export function guideInfo(g: DocGuide): { name: string; about: string } {
  const info = pageInfo(`guide/${g.id}`);
  if (info) return info;
  const about = g.description.split(/(?<=\.)\s+/).filter((s) => !/^(Use|For|Load|To) /.test(s));
  return { name: g.title.replace(/`/g, ''), about: about.join(' ') };
}

/** What the page of a guide says, without its title. */
export const guideText = (g: DocGuide): string => g.text || g.markdown.replace(/^\s*# .*\n/, '');

export function renderGuide(page: Page, g: DocGuide): void {
  const { name, about } = guideInfo(g);
  page.title(name, about);
  page.article.append(markdown(guideText(g), page.symbols));
  const agents = link(`/${g.sourceFile}`, g.text ? 'The version for coding agents' : 'The same text as a file');
  page.article.append(el('p', 'note', agents, g.text ? ' is shorter, denser and has every detail. They load it as the skill ' : ' is what agents load as the skill ', el('code', '', g.id), '.'));
}

/** Usage with a line for each option, as it would be typed over several lines. */
function usageLines(usage: string): string {
  return usage
    .split(/ \| (?=zrowui )/)
    .map((one) => one.replace(/ (?=(?:\[?--\w))(?![^[]*\])| (?=\[)/g, '\n    ').replace(/\n {4}(?=\| )/g, ' '))
    .join('\n\n');
}

function commandRow(c: DocCommand, page: Page): HTMLElement[] {
  const h = el('h3', '', c.name);
  h.id = c.name;
  const example = CLI_COMMANDS.find((x) => x.cmd === c.name)?.example;
  const out: HTMLElement[] = [h, prose('', c.summary, page.symbols)];
  if (example) out.push(shell(example));
  out.push(el('details', 'options', el('summary', '', 'All options'), el('pre', '', el('code', '', usageLines(c.usage))), sourceLink(page.docs, c)));
  return out;
}

function table(head: string[], rows: (Node | string)[][]): HTMLElement {
  const body = el('tbody', '', ...rows.map((r) => el('tr', '', ...r.map((c) => el('td', '', c)))));
  const cols = head.map((h) => {
    const th = el('th', '', h);
    th.scope = 'col';
    return th;
  });
  return el('div', 'table-wrap', el('table', '', el('thead', '', el('tr', '', ...cols)), body));
}

function entries(list: DocEntry[], page: Page): HTMLElement[] {
  return list.map((e) => el('div', 'row row-entry', el('code', 'row-name', e.name), prose('', e.summary, page.symbols), sourceLink(page.docs, e)));
}

export function renderCli(page: Page): void {
  const { article, docs } = page;
  article.append(prose('', `Install it with \`${INSTALL}\`, or build it from the repository with \`blood build app/zrowui_cli -o target/zrowui\`. The pictures are of scenes that are built in, such as \`counter\`. For your own views use a test, as in \`zrowui-ui-testing\`.`, page.symbols));
  const known = new Set(COMMAND_GROUPS.flatMap((g) => g.commands));
  const groups = [...COMMAND_GROUPS, { name: 'More', commands: docs.cli.map((c) => c.name).filter((n) => !known.has(n)) }];
  for (const g of groups) {
    const commands = g.commands.flatMap((n) => docs.cli.find((c) => c.name === n) ?? []);
    if (commands.length) article.append(el('h2', '', g.name), ...commands.flatMap((c) => commandRow(c, page)));
  }
  article.append(el('h2', '', 'What the audit checks'), ...entries(docs.auditChecks, page));
}

export function renderTargets(page: Page): void {
  const { article, docs } = page;
  const rows = TARGET_ROWS.map((t): (Node | string)[] => {
    const packages = el('span', '');
    packages.append(...t.packages.split(', ').flatMap((p, i) => [i ? ', ' : '', page.symbols.span(p) ?? p]));
    return [el('strong', '', t.platform === 'WASM32' ? 'Web' : t.platform), t.windowAndGpu, packages];
  });
  article.append(table(['Platform', 'Window and GPU', 'Packages'], rows));
  article.append(el('h2', '', 'What differs'));
  article.append(
    markdown(
      [
        '- **Shaders of your own.** Write one GLSL file and run `zrowui shaders`. Vulkan on Linux and Android runs the compiled SPIR-V (with optional `spirv-opt`). macOS and iOS run `.metallib` when built on a Mac with Xcode `xcrun metal`; without a prebuilt library, Metal compiles MSL at runtime and caches pipelines in `MTLBinaryArchive` (skipped on iOS Simulator). Windows compiles HLSL on first draw and caches `.dxbc` plus `ID3D12PipelineLibrary` PSOs on disk. The browser runs the GLSL body directly. Only runtime `register_shader_body` source compilation is limited to Metal and the web. See `zrowui-shaders`.',
        '- **Abilities of a phone.** The same code asks for the camera or a place on iOS and Android. On macOS and Linux an ability that is not there is answered `Unavailable`. See `zrowui-abilities`.',
        '- **Packing and shipping.** `zrowui run`, `zrowui pack ios|android`, and `zrowui export ios|android` handle phones. Desktop installers, signing, delta updates, TestFlight, and Google Play delivery use an external tool such as [Zroship](https://ship.zrow.dev). See the [release guide](https://ui.zrow.dev/docs/guide/zrowui-release/).',
      ].join('\n'),
      page.symbols,
    ),
  );
  article.append(el('h2', '', 'How far each has been checked'));
  const p = el('p', '', 'The repository keeps a log of what was built and run for each target, with the commands to repeat it: ', sourceLink(docs, { file: 'docs/CROSS_PLATFORM_VERIFICATION.md' }), '. It was written with Blood 0.0.19.');
  article.append(p);
}

export function renderFeel(page: Page): void {
  const { article, docs } = page;
  article.append(prose('', 'A control plays its cue by itself. `zrowui-feel` shows how to change one.', page.symbols));
  const names: Record<string, string> = { Control: 'Controls', Hover: 'Hover', Notice: 'Notices' };
  for (const kind of new Set(docs.cues.map((c) => c.kind))) {
    const rows = docs.cues
      .filter((c) => c.kind === kind)
      .map((c): (Node | string)[] => {
        const play = el('button', 'cue', c.name);
        play.type = 'button';
        play.setAttribute('data-cue', 'none');
        play.setAttribute('aria-label', `Play ${c.name}`);
        play.addEventListener('click', (ev) => feel.play(c.name, feel.panFromEvent(ev), true));
        return [play, c.sound, `${c.rate.toFixed(2)}×`, `${c.db} dB`, c.tap === 'None' ? '' : c.tap];
      });
    const t = table(['Cue', 'Sound', 'Speed', 'Level', 'Tap'], rows);
    t.classList.add('cues');
    article.append(el('h2', '', names[kind] ?? kind), t);
  }
}

export function renderFilm(page: Page): void {
  page.article.append(prose('', 'A shot names one for its entrance, and `ground_view` draws one behind everything. `zrowui-film-graphics` shows both, and how to write your own.', page.symbols));
  page.article.append(...entries(page.docs.shaders, page));
}

/** The plain text of an upgrade guide as markdown: underlined and `Name:` lines are headings, indented lines are code. */
function upgradeMarkdown(text: string): string {
  const out: string[] = [];
  const lines = text.split('\n');
  let code: string[] = [];
  const flush = () => {
    if (code.some((l) => l.includes('`'))) out.push('', code.join(' '), '');
    else if (code.length) out.push(/^Dep\b/.test(code[0]) ? '```blood' : '```sh', ...code, '```', '');
    code = [];
  };
  let commands = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^[=-]{3,}$/.test(lines[i + 1] ?? '')) {
      i++;
      continue;
    }
    if (/^ {2,}\S/.test(line) && !/^\s+- /.test(line)) {
      // Under a bullet it is the rest of its sentence, unless the bullet ends with a colon.
      const before = out[out.length - 1] ?? '';
      if (code.length || !/^\s*- /.test(before) || before.trim().endsWith(':')) code.push(line.replace(/^ {2}/, ''));
      else out[out.length - 1] += ` ${line.trim()}`;
      continue;
    }
    if (commands && line.startsWith('- ')) {
      code.push(line.slice(2));
      continue;
    }
    flush();
    const name = line.match(/^([A-Z][^:]*):$/);
    const field = line.match(/^([A-Z][\w ]+): (.+)$/);
    if (name) commands = name[1] === 'Verify';
    if (name) out.push('', `### ${name[1]}`, '');
    else if (field?.[1] === 'Version') continue;
    else if (field) out.push(`- **${field[1]}:** ${field[2]}`);
    else out.push(line);
  }
  flush();
  return out.join('\n');
}

export function renderUpgrade(page: Page): void {
  const { article, docs } = page;
  for (const u of docs.upgrades) article.append(el('h2', '', u.version), markdown(upgradeMarkdown(u.content), page.symbols));
  article.append(el('p', 'note', 'For scripts and agents the same text is in ', link('/UPGRADE.txt', 'UPGRADE.txt'), '. ', link(href('quickstart', 'add-zrowui-to-a-package-you-have'), 'How to add zrowui to a package')));
}
