// The first two pages. They need nothing from docs.json, so they are there at once.
import { asset } from '../shared/asset';
import { el, link } from '../landing/dom';
import { AGENT_PROMPT, INSTALL, INSTALL_PS, NEW_APP, NOT_PUBLIC, REPO_IS_PUBLIC, REMOTE_DEP_MANIFEST, REMOTE_PKG_CLI } from '../landing/data';
import HELLO from '../landing/hello.blood?raw';
import { codeBlock, markdown, prose, shell } from './code';
import { FIRST_FUNCTIONS, pageInfo } from './content';
import { href, pageHref } from './route';
import type { Symbols } from './symbols';

/** The version of Blood that zrowui is built with, as in `toolchain` of docs.json. */
const BLOOD = '0.0.29';

/** What somebody wants to do, and the page that shows how. */
const NEXT: [string, string][] = [
  ['Make it look right', 'guide/zrowui-style'],
  ['React to keys and the pointer', 'guide/zrowui-input'],
  ['Make it move', 'guide/zrowui-motion'],
  ['Show ten thousand rows', 'guide/zrowui-lists'],
  ['Read a file without a freeze', 'guide/zrowui-lane'],
  ['Test it without a window', 'guide/zrowui-ui-testing'],
  ['Run it on a phone', 'guide/zrowui-phone'],
  ['Give it to other people', 'guide/zrowui-release'],
];

function picture(): HTMLElement {
  const img = el('img', '');
  img.src = asset('media/code.jpg');
  img.alt = 'A window with the number 3 and two buttons, Add and Reset. Two small pixel creatures walk below it at dusk.';
  img.setAttribute('fetchpriority', 'high');
  img.width = 1980;
  img.height = 1230;
  return el('figure', 'picture', el('div', '', img), el('figcaption', '', 'The app below, after three presses and with a larger number.'));
}

export function renderOverview(article: HTMLElement): void {
  const lines = HELLO.trim().split('\n').length;
  article.append(
    el(
      'div',
      'opening',
      el(
        'div',
        '',
        el('h1', '', 'Build an app with zrowui'),
        el(
          'p',
          'lead',
          'zrowui is a UI engine written in Blood. You describe the interface as a tree of views, and the engine lays it out and draws it on the GPU. The same tree runs on macOS, Linux, Windows, iOS, Android and in the browser.',
        ),
        el('div', 'actions', link(href('quickstart'), 'Start with the quickstart', 'btn-primary'), link(href('packages'), 'Browse the packages', 'quiet-link')),
      ),
      picture(),
    ),
    el('h2', '', 'A whole app'),
    markdown(
      `These ${lines} lines are \`app/hello_demo\` in the repository. A press sends a message, \`update\` changes the state, and \`view\` is asked for the interface again. The engine compares it with the one before and changes what differs.`,
    ),
    codeBlock(HELLO.trim(), 'blood', 'main.blood'),
    prose('', 'To run it, install the tool and let it make a project:'),
    codeBlock(`${INSTALL}\n${NEW_APP}`, 'sh'),
    el('h2', '', 'What do you want to do?'),
  );
  const list = el('dl', 'next-steps');
  for (const [want, page] of NEXT) {
    const info = pageInfo(page)!;
    list.append(el('div', '', el('dt', '', link(pageHref(page), want)), el('dd', '', info.about)));
  }
  const look = el('p', '');
  look.append('If you know the name of a call, press ', el('kbd', '', '/'), ' and type it. The ', link(href('packages'), 'reference'), ' has a page for every public type, and ', link(href('cli'), 'zrowui'), ' has its own.');
  const agents = el('p', '');
  agents.append('Every guide here has a twin for coding agents, a skill with all the details. ', link(href('quickstart', 'teach-your-agent'), 'Install them into your project'), ', or give a model ', link('/llms.txt', 'llms.txt'), ' to read.');
  article.append(list, el('h2', '', 'Look something up'), look, el('h2', '', 'Work with an agent'), agents);
}

export function renderQuickstart(article: HTMLElement, symbols?: Symbols): void {
  const text = (md: string) => article.append(markdown(md, symbols));
  const h = (name: string) => article.append(el('h2', '', name));
  article.append(el('h1', '', 'Quickstart'), prose('lead', pageInfo('quickstart')!.about));

  h('Install the tool');
  text('Use a Mac with Apple silicon, Linux with glibc 2.38 or newer on x86-64-v3 or arm64, or Windows 10/11 x64. On Linux you need Git, Clang 16 or newer and the HarfBuzz development headers. To open a window, use a Wayland session with a Vulkan driver. On Debian 13 with Mesa:');
  article.append(codeBlock('sudo apt install curl ca-certificates git clang lld llvm libharfbuzz-dev libwayland-client0 libxkbcommon0 libvulkan1 mesa-vulkan-drivers fonts-dejavu-core', 'sh'));
  text(`On macOS and Linux, the installer puts \`zrowui\` in \`~/.zrowui/bin\`. If you have no Blood, it installs version ${BLOOD} as well.`);
  article.append(codeBlock(INSTALL, 'sh'));
  text(`On Windows x64, install Git, Visual Studio Build Tools (C++ x64 workload + Windows SDK), and LLVM (\`clang\` and \`lld-link\`). Then in PowerShell, the installer puts \`zrowui.exe\` in \`%USERPROFILE%\\.zrowui\\bin\` and Blood ${BLOOD} under \`%USERPROFILE%\\.blood\\toolchains\\v${BLOOD}\` if missing:`);
  article.append(codeBlock(INSTALL_PS, 'powershell'));
  text('Open a new terminal or run the PATH command the installer prints.');
  const source = el('details', '', el('summary', '', 'No Linux archive? Build from source'));
  source.append(
    markdown('Release `v0.3.1` has no Linux archive. Its Git dependency also fails to build on Linux. Use the same commit from `main` for both the tool and the app instead. These commands replace the install and app creation steps.'),
    codeBlock(`curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh | sh -s -- --version ${BLOOD}
export PATH="$HOME/.blood/bin:$HOME/.zrowui/bin:$PATH"
git clone --depth 1 https://github.com/StringNick/zrowui.git
cd zrowui
blood pkg fetch
blood build app/zrowui_cli --release -o target/zrowui
mkdir -p "$HOME/.zrowui/bin"
install -m 755 target/zrowui "$HOME/.zrowui/bin/zrowui"
cd ..
zrowui new my-app --rev "$(git -C zrowui rev-parse HEAD)"
cd my-app
blood pkg lock
blood run app`, 'sh'),
  );
  article.append(source);
  if (!REPO_IS_PUBLIC) article.append(prose('note', NOT_PUBLIC));

  h('Make an app');
  article.append(codeBlock(NEW_APP, 'sh'));
  text('To test and build without a window, replace `blood run app` with the commands below. Run `./my-app` on the desktop.');
  article.append(codeBlock('blood test\nblood build app --release -o my-app', 'sh'));
  text('A window opens with a number and two buttons. The first build takes a few minutes, because it builds the engine too. The next ones take only your own code.');
  text('The folder has a `package.blood` with zrowui in it, the app, a test, an `AGENTS.md`, and the skills in `.agents/skills`. The app is about this long:');
  article.append(codeBlock(HELLO.trim(), 'blood', 'main.blood'));
  text(
    `Everything comes from \`zrowui_ui\`. ${FIRST_FUNCTIONS.zrowui_ui
      .slice(1, 4)
      .map((n) => `\`${n}\``)
      .join(', ')} build the tree, a \`Style\` says how a node looks, and \`run\` opens the window. The guide \`zrowui\` builds a larger app step by step.`,
  );

  h('Change it and look');
  article.append(codeBlock('blood check\nblood test\nblood run app', 'sh'));
  text('A message that `update` does not handle is an error of the compiler. The test presses a button and saves a picture in `.shots/app.png`, with no window open. `zrowui-ui-testing` shows more of it.');

  h('Let an agent do it');
  text('Paste this into the chat of a coding agent and finish the last line:');
  article.append(codeBlock(AGENT_PROMPT, 'text'));

  h('Teach your agent');
  text('A new app has the skills already. In a project of your own, this puts them into `.agents/skills`, with links in `.claude/skills`:');
  article.append(codeBlock('zrowui install-skills --dir . --llms', 'sh'));
  const files = el('p', '');
  files.append('For a model without skills there are two plain files: ', link('/llms.txt', 'llms.txt'), ' is a short orientation, and ', link('/llms-full.txt', 'llms-full.txt'), ' has the signatures.');
  article.append(files);

  h('Add zrowui to a package you have');
  text('There is no central registry. A dependency is a Git address and a tag. `latest` is the newest release, and a version like `v0.2.4` works too. `package.lock` keeps the commit you have until you run `blood pkg update`. In the folder of your package:');
  article.append(shell(REMOTE_PKG_CLI));
  text('The dependency in your `package.blood` looks like this:');
  article.append(codeBlock(REMOTE_DEP_MANIFEST, 'blood', 'package.blood'));
  text(
    'The first time, `blood pkg add` stops and prints `Grant` lines for the packages that zrowui needs itself. Copy them into your `workspace.blood`, or into `package.blood` if you have no workspace, and run it again. An app made with `zrowui new` has them already. Grants of a fetched package do not count, and a package that you depend on directly takes no `Grant`.\n\nOther packages are added the same way. Pass `--name` when the folder has another name than the package: `pkg/lane` is `zrowui_lane`, and `pkg/feel` is `zrowui_feel`.',
  );
}
