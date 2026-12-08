import { installSteps, installTranslation } from "./translation-setup.mjs";

try {
  console.log(
    "Python ve yerel çeviri kuruluyor. İlk kurulum birkaç yüz MB indirebilir.",
  );
  await installTranslation({
    onStep: (index) =>
      console.log(
        `[${index + 1}/${installSteps.length}] ${installSteps[index]}…`,
      ),
  });
  console.log(
    `Kurulum tamamlandı. ${process.platform === "win32" ? "Baslat.cmd" : "sh Baslat.sh"} ile uygulamayı aç, Kelimelerim > Eksikleri tamamla düğmesine bas.`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
