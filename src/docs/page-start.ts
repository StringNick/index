// The first two pages. They need nothing from docs.json, so they are there at once.
import { asset } from '../shared/asset';
import { el, link } from '../landing/dom';
import { REMOTE_DEP_MANIFEST, REMOTE_PKG_CLI, REPO_URL } from '../landing/data';
import HELLO from '../landing/hello.blood?raw';
import { codeBlock, markdown, prose, shell } from './code';
import { FIRST_FUNCTIONS, pageInfo } from './content';
import { href, pageHref } from './route';
import type { Symbols } from './symbols';

/** The version of Blood that zrowui is built with, as in `toolchain` of docs.json. */
const BLOOD = '0.0.23';

const RUN_IT = `git clone ${REPO_URL}.git
cd zrowui-blood
blood run app/hello_demo`;

const HELLO_MANIFEST = `Package {
    name: "zrowui_hello_demo"
    version: "0.1.0"
    entry: "zrowui_hello_demo.main"
    ffi: Ffi {}
    deps: [
        Dep { name: "zrowui_ui", allow_ffi: true, caps: [.Env] },
    ]
}`;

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
    prose('', `To run it, you need Blood ${BLOOD} and a copy of the repository:`),
    codeBlock(RUN_IT, 'sh'),
    el('h2', '', 'What do you want to do?'),
  );
  const list = el('dl', 'next-steps');
  for (const [want, page] of NEXT) {
    const info = pageInfo(page)!;
    list.append(el('div', '', el('dt', '', link(pageHref(page), want)), el('dd', '', info.about)));
  }
  const look = el('p', '');
  look.append('If you know the name of a call, press ', el('kbd', '', '/'), ' and type it. The ', link(href('packages'), 'reference'), ' has a page for every public type, and ', link(href('cli'), 'zrowui-cli'), ' has its own.');
  const agents = el('p', '');
  agents.append('Every guide here is also a skill that a coding agent can load. ', link(href('quickstart', 'teach-your-agent'), 'Install them into your project'), ', or give a model ', link('/llms.txt', 'llms.txt'), ' to read.');
  article.append(list, el('h2', '', 'Look something up'), look, el('h2', '', 'Work with an agent'), agents);
}

export function renderQuickstart(article: HTMLElement, symbols?: Symbols): void {
  const text = (md: string) => article.append(markdown(md, symbols));
  const h = (name: string) => article.append(el('h2', '', name));
  article.append(el('h1', '', 'Quickstart'), prose('lead', pageInfo('quickstart')!.about));

  h('Run a demo');
  text(`You need Blood ${BLOOD}, with \`~/.blood/bin\` in your \`PATH\`. Clone the repository and run the smallest app in it:`);
  article.append(codeBlock(RUN_IT, 'sh'));
  text('A window opens with a number and two buttons. `app/counter_demo` and `app/gallery_demo` show more, and both also run without a window:');
  article.append(codeBlock('blood run app/counter_demo -- --headless', 'sh'));

  h('Add zrowui to your package');
  text('There is no central registry. A dependency is a Git address and a tag, and `package.lock` pins it. In the folder of your package:');
  article.append(shell(REMOTE_PKG_CLI));
  text('The dependency in your `package.blood` looks like this:');
  article.append(codeBlock(REMOTE_DEP_MANIFEST, 'blood', 'package.blood'));
  text(
    '`blood pkg add` also prints `Grant` lines for the packages that zrowui needs itself. Copy them into your `workspace.blood`, or into `package.blood` if you have no workspace. Grants of a fetched package do not count, and a package that you depend on directly takes no `Grant`.\n\nOther packages are added the same way. Pass `--name` when the folder has another name than the package: `pkg/lane` is `zrowui_lane`, and `pkg/feel` is `zrowui_feel`.',
  );

  h('Write the app');
  text('A program needs a namespace, a state, messages, two functions and a `main`. This is all of `app/hello_demo`:');
  article.append(codeBlock(HELLO.trim(), 'blood', 'main.blood'));
  text('Its manifest names the function to start with. The demo lives in the workspace of zrowui, so its dependency has no source. Yours has the one from the step before.');
  article.append(codeBlock(HELLO_MANIFEST, 'blood', 'package.blood'));
  text(
    `Everything comes from \`zrowui_ui\`. ${FIRST_FUNCTIONS.zrowui_ui
      .slice(1, 4)
      .map((n) => `\`${n}\``)
      .join(', ')} build the tree, a \`Style\` says how a node looks, and \`run\` opens the window. The guide \`zrowui-blood\` goes through them one by one.`,
  );

  h('Check and run');
  article.append(codeBlock('blood check path/to/your_app\nblood run path/to/your_app', 'sh'));
  text('A message that `update` does not handle is an error of the compiler. When it runs, look at it without opening a window: \`zrowui-ui-testing\` shows how a test presses a button and saves a picture.');

  h('Teach your agent');
  text('`zrowui-cli` puts all guides into a project as skills, in `.agents/skills` with links in `.claude/skills`. Build it once from the repository:');
  article.append(codeBlock('blood build app/zrowui_cli -o target/zrowui-cli', 'sh'));
  text('Then, with it in your `PATH`, in the folder of your project:');
  article.append(codeBlock('zrowui-cli install-skills --dir . --llms', 'sh'));
  const files = el('p', '');
  files.append('For a model without skills there are two plain files: ', link('/llms.txt', 'llms.txt'), ' is a short orientation, and ', link('/llms-full.txt', 'llms-full.txt'), ' has the signatures.');
  article.append(files);
}
