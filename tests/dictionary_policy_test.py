import copy
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'scripts'))
from dictionary_policy import apply_policy, is_abbreviation, POLICY, EXCLUDED


class DictionaryPolicyTest(unittest.TestCase):
    def test_remove_names_and_preserve_common_noun_senses(self):
        names = {'ҒАЛИП', 'ЛӘЙСӘН', 'РӘХИМ', 'СУРАШ', 'ТӨКЛӘҪ', 'ХӨСӘЙЕН', 'ҺОМАЙ', 'ЯБРАИЛ'}
        self.assertEqual(set(POLICY['excludedNames']), names)
        entries = [{'display': word, 'definitions': {'ru': []}} for word in sorted(names)]
        kinya = {'display': 'КИНЙӘ', 'definitions': {
            'ru': [{'text': 'младший из детей'}, {'text': 'Кинья, Кинзя'}],
            'en': [{'text': 'lastborn'}]}}
        entries.extend([kinya, {'display': 'ИНСАФ', 'definitions': {'ru': [
            {'text': 'Инсаф'}, {'text': 'справедливость'}]}},
            {'display': 'СУЛПАН', 'definitions': {'ru': [{'text': 'Венера'}]}}])
        raw = {'starterWords': ['ҒАЛИП', 'КИНЙӘ', 'ИНСАФ']}
        full = {'entries': entries}
        apply_policy(raw, full)
        self.assertTrue(names.isdisjoint(raw['words']))
        self.assertEqual(raw['starterWords'], ['КИНЙӘ', 'ИНСАФ'])
        self.assertEqual(set(raw['targetWords']), {'КИНЙӘ', 'ИНСАФ', 'СУЛПАН', 'ҠАЙСЫ'})
        kept = {e['display']: e['definitions'] for e in full['entries']}
        self.assertEqual(kept['КИНЙӘ'], {'ru': [{'text': 'младший из детей'}],
                                         'en': [{'text': 'lastborn'}]})
        self.assertEqual(kept['ИНСАФ']['ru'], [{'text': 'справедливость'}])
        snapshot = copy.deepcopy((raw, full))
        apply_policy(raw, full)
        self.assertEqual((raw, full), snapshot)

    def test_import_removes_abbreviations_and_restores_qaysy_idempotently(self):
        entries = [{'display': word, 'definitions': {'ru': [{'text': text}]}}
                   for word, text in [('КГ', 'килограмм'), ('МӘК', 'мак'), ('ГЕР', 'гиря'),
                                      ('АЙ', 'луна'), ('ҠЫҪҠАРТМА', 'сокращение'),
                                      ('ИҢЕШ', 'сокращение длины продольных ниток')]]
        raw, full = {'starterWords': ['АЙ', 'КГ']}, {'entries': entries}
        apply_policy(raw, full)
        self.assertEqual(set(raw['words']), {'АЙ', 'ҠЫҪҠАРТМА', 'ИҢЕШ', 'ҠАЙСЫ'})
        self.assertEqual(raw['starterWords'], ['АЙ'])
        before = copy.deepcopy((raw, full))
        apply_policy(raw, full)
        self.assertEqual((raw, full), before)

    def test_2_10_4_exact_selection_is_excluded_without_a_blanket_plural_rule(self):
        selected = POLICY['requestedRemovalBatches']['2.10.4']['words']
        expected = {'АҠТАР', 'БОРОНҒОЛАР', 'ЙӘШЕЛДӘР', 'КАНИКУЛДАР',
                    'ҠАЛҠАНЛЫЛАР', 'ТАҘҘАР', 'УМЫРТҠАЛЫЛАР', 'ҺӨТИМӘРҘӘР',
                    'ҺӘНӘКСЕЛӘР', 'ЯҢЫЛАР', 'ЙӘШТӘР', 'ИМЕҘЕҮСЕЛӘР', 'БАҪМАҠТАР',
                    'БОТИНКА', 'КЕРӘШЕН', 'СИМЕШКӘ', 'СҮБӘК', 'ТӨРКИ', 'ТРУСИК',
                    'АЭРОСАНА', 'КОЛГОТКА', 'КОНСЕРВА', 'НОСИЛКА', 'ОБОЙ', 'САНА',
                    'ЫШТАН', 'КАРИАТИДА', 'КАСТАНЬЕТА', 'КАТАКОМБА', 'КӨНГӨРӘ',
                    'КӘЙЛӘ', 'ҠАЗЫЙ', 'ПРЕНИЕ', 'РЕГАЛИЯ', 'САНДАЛЫЙ', 'ТАПОЧКА',
                    'ФОРТЕПЬЯНО', 'РЕЦЕПТАР'}
        self.assertEqual(len(selected), 38)
        self.assertEqual(set(selected), expected)
        # БАЛАЛАР is a future-import fixture: an unselected plural must not
        # be rejected by an inferred general rule. It is not added to data.
        preserved = {'УЛЫ': 'его сын', 'ҠЫҘ': 'дочь', 'ҠАЙСЫ': 'ножницы',
                     'АЛДАР': 'обманщик', 'ДӘФТӘР': 'тетрадь', 'БАЛАЛАР': 'дети'}
        entries = [{'display': word, 'definitions': {'ru': [] if word == 'РЕЦЕПТАР'
                    else [{'text': 'выбранное слово'}]}}
                   for word in selected]
        preserved_entries = [{'display': word, 'definitions': {'ru': [{'text': text}]}}
                             for word, text in preserved.items()]
        entries += copy.deepcopy(preserved_entries)
        raw, full = {'starterWords': ['БАҪМАҠТАР', 'ҠЫҘ', 'ЙӘШТӘР']}, {'entries': entries}
        apply_policy(raw, full)
        self.assertEqual(set(raw['words']), set(preserved))
        self.assertEqual(set(raw['targetWords']), set(preserved))
        self.assertEqual(raw['starterWords'], ['ҠЫҘ'])
        self.assertEqual(full['entries'], preserved_entries)
        before = copy.deepcopy((raw, full))
        apply_policy(raw, full)
        self.assertEqual((raw, full), before)

    def test_new_source_marked_abbreviations_are_rejected(self):
        for sense in [{'text': 'единица (сокращение)'}, {'text': 'unit', 'tags': ['abbreviation']},
                      {'text': 'short for a longer name'}, {'text': 'сокр. от названия'}]:
            self.assertTrue(is_abbreviation({'display': 'ТЕСТ', 'definitions': {'ru': [sense]}}))

    def test_ethnonyms_and_requested_forms_do_not_return_on_import(self):
        blocked = set(POLICY['requestedRemovalAliases'].values()) | set(POLICY['excludedEthnonyms'])
        preserved = {'БАШҠОРТ': 'башкир', 'ҺАРЫҠ': 'овца', 'СӘНСКӘК': 'татарник',
                     'ҠАЛЫМ': 'калым', 'БАСҠАҠ': 'сборщик дани во времена татаро-монгольского ига',
                     'ҠАТАЙ': 'название башкирского рода', 'ХАЛЫҠ': 'народ'}
        entries = [{'display': word, 'definitions': {'ru': [{'text': text}]}}
                   for word, text in {**{w: 'контрольное значение' for w in blocked}, **preserved}.items()]
        raw, full = {'starterWords': ['ТАТАР', 'БАШҠОРТ']}, {'entries': entries}
        apply_policy(raw, full)
        self.assertFalse(blocked.intersection(raw['words']))
        self.assertTrue(set(preserved).issubset(raw['words']))
        self.assertEqual(raw['starterWords'], ['БАШҠОРТ'])
        self.assertFalse(EXCLUDED.intersection(raw['targetWords']))

    def test_2_10_1_selection_is_removed_without_excluding_other_near_translations(self):
        selected = POLICY['requestedRemovalBatches']['2.10.1']['words']
        self.assertEqual(len(selected), 61)
        self.assertEqual(len(set(selected)), 61)
        preserved = {'АЛЛА': 'аллах', 'АУЫЛ': 'аул', 'КАНАУЫС': 'канаус',
                     'НУЖА': 'нужда', 'ҠАРБУЗ': 'арбуз'}
        entries = [{'display': word, 'definitions': {'ru': [{'text': 'старое значение'}]}}
                   for word in selected]
        entries += [{'display': word, 'definitions': {'ru': [{'text': text}]}}
                    for word, text in preserved.items()]
        original_preserved = copy.deepcopy(entries[-len(preserved):])
        raw, full = {'starterWords': ['ИМБИР', 'АУЫЛ']}, {'entries': entries}
        apply_policy(raw, full)
        self.assertEqual(set(raw['words']), set(preserved) | {'ҠАЙСЫ'})
        self.assertEqual(raw['starterWords'], ['АУЫЛ'])
        self.assertEqual([e for e in full['entries'] if e['display'] in preserved], original_preserved)
        before = copy.deepcopy((raw, full))
        apply_policy(raw, full)
        self.assertEqual((raw, full), before)


if __name__ == '__main__':
    unittest.main()
