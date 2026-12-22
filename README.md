# Слова

Офлайн-игра для Android. Из букв в круге нужно составлять башкирские существительные. Для найденных слов доступны русские переводы.

[Скачать APK](https://github.com/luckyanon/bashkir-words/releases/latest) · [Все версии](https://github.com/luckyanon/bashkir-words/releases)

## Режимы

- **Классика.** На поле 8–12 слов. Дополнительные слова дают по 5 монет, прохождение уровня — 60. Открыть букву стоит 20 монет.
- **Хардкор.** От 30 слов на поле. Подсказок нет. Поле можно перемещать, масштабировать и пересобирать. За прохождение начисляется 6 монет за каждое слово поля и 12 за каждое бонусное слово.

Прогресс режимов хранится на устройстве раздельно. Баланс и настройки общие.

## Разработка

Node.js 24, JDK 21, Android SDK 36, Build Tools 36.0.0. Путь к SDK задаётся в `ANDROID_HOME` или `android/local.properties`.

```sh
npm ci
npm start
```

## Сборка Android в Windows

```powershell
npm run build:android
npx cap sync android
.\android\gradlew.bat -p android :app:assembleRelease
```

Gradle создаёт неподписанный APK в `android/app/build/outputs/apk/release/`. Для обновления установленной игры нужна подпись тем же ключом.

## Проверки

```sh
npm test
node scripts/benchmark-hardcore.mjs
python -m pip install -r scripts/requirements-dictionary-audit.txt
python -m unittest discover -s tests -p "*_test.py"
```

## Данные

Словарь и наборы букв находятся в [public/data](public/data). Правила отбора заданы в [dictionary-policy.json](scripts/dictionary-policy.json). После изменения словаря выполните `npm run levels`. Архивы в `public/data/migrations` нужны для переноса сохранений.

Раскладку хардкора строит [модуль Rust](rust/hardcore) с резервной реализацией на JavaScript. Для пересборки WebAssembly выполните `rustup target add wasm32-unknown-unknown` и `npm run build:wasm`.

[Источники и лицензии](public/ATTRIBUTION.md) · [Шрифты](public/assets/FONT-LICENSE.txt) · [Музыка](public/assets/MUSIC-LICENSE.txt)
