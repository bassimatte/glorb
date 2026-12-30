import json
import re
import unittest
from pathlib import Path


class DiscoveryTests(unittest.TestCase):
    def test_public_identity(self):
        html = Path('docs/index.html').read_text()
        app = json.loads(html.split('<script type="application/ld+json">')[1].split('</script>')[0])
        self.assertEqual(app['@type'], 'WebApplication')
        self.assertEqual(app['url'], 'https://bassimatte.github.io/glorb/')
        self.assertIn(f'rel="canonical" href="{app["url"]}"', html)
        source = app['isBasedOn']
        self.assertEqual(source['@type'], 'SoftwareSourceCode')
        self.assertEqual(source['codeRepository'], 'https://github.com/bassimatte/glorb')
        self.assertEqual(source['author']['@id'], app['author']['@id'])
        for name in ('llms.txt', 'llms-full.txt'):
            self.assertIn(f'href="{name}"', html)
            guide = (Path('docs') / name).read_text()
            for value in (app['url'], source['codeRepository'], app['author']['name']):
                self.assertIn(value, guide)

    def test_guide_matches_catalogue(self):
        html = Path('docs/index.html').read_text()
        presets = re.findall(r'<button [^>]*data-mode="[^"]+">([^<]+)</button>', html)
        guide = Path('docs/llms-full.txt').read_text()
        self.assertEqual(len(presets), 28)
        self.assertCountEqual(presets, re.findall(r'^- \*\*(.*?)\*\* —', guide, re.M))

    def test_static_guides(self):
        from build_guides import PAGES, SITE, pages
        for path, html in pages():
            with self.subTest(path=path):
                self.assertEqual(path.read_text(encoding='utf-8'), html, 'Run python build_guides.py')
                slug = path.parent.name
                url = SITE + slug + '/'
                self.assertIn(f'href="{slug}/"', Path('docs/index.html').read_text())
                for file in ('README.md', 'docs/llms.txt', 'docs/llms-full.txt'):
                    self.assertIn(url, Path(file).read_text())
                schema = json.loads(html.split('<script type="application/ld+json">')[1].split('</script>')[0])
                self.assertEqual(schema['url'], url)
                for key in PAGES:
                    self.assertIn(f'href="../{key}/"', html)
                if slug == 'presets':
                    self.assertEqual(len(schema['mainEntity']['itemListElement']), 28)
                if slug == 'faq':
                    self.assertEqual(len(schema['mainEntity']), html.count('<details>'))
                if slug == 'licensing':
                    self.assertIn('SOFTWARE-LICENSING.md', html)
                    self.assertIn('glorb/blob/main/LICENSE', html)
