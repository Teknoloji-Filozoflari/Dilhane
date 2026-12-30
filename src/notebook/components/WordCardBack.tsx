import { ArticleWord } from "./ArticleWord";
import { ExampleText } from "./ExampleText";
import { SpeakButton } from "./SpeakButton";
import { Text, View } from "react-native";
import type { Word } from "../../model";
import { styles } from "../styles";
import { wordContexts } from "../../word-context";
import { useLanguage } from "../language";
import { withArticle } from "../../german";
import { germanVerbLine } from "../../german";
export function WordCardBack({
  word,
  showWord = true,
}: {
  word: Word;
  showWord?: boolean;
}) {
  const { inflection } = useLanguage();
  return (
    <View style={{ gap: 10 }}>
      {showWord && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text selectable style={styles.h2}>
            <ArticleWord
              name={withArticle(word)}
              article={word.noun?.article}
            />
          </Text>
          <SpeakButton text={withArticle(word)} />
        </View>
      )}
      <Text selectable style={styles.h2}>
        {word.meaning}
      </Text>
      {!!word.definition && (
        <Text selectable style={styles.hint}>
          {word.definition}
        </Text>
      )}
      {!!word.example && (
        <ExampleText word={word} sentence={word.example} style={styles.hint} />
      )}
      {!!word.translation && (
        <Text selectable style={styles.hint}>
          {word.translation}
        </Text>
      )}
      {!!word.senses?.length && (
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Diğer anlamlar</Text>
          {word.senses.map((sense, index) => (
            <View key={index} style={{ gap: 4 }}>
              <Text selectable style={styles.hint}>
                {sense.meaning}
                {sense.definition ? ` · ${sense.definition}` : ""}
              </Text>
              {!!sense.example && (
                <ExampleText
                  word={word}
                  sentence={sense.example}
                  style={styles.hint}
                />
              )}
              {!!sense.translation && (
                <Text selectable style={styles.hint}>
                  {sense.translation}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
      {!!word.synonyms && (
        <Text selectable style={styles.hint}>
          Eş anlamlılar: {word.synonyms}
        </Text>
      )}
      {!!word.antonyms && (
        <Text selectable style={styles.hint}>
          Zıt anlamlılar: {word.antonyms}
        </Text>
      )}
      {!!word.noun?.plural && (
        <Text style={styles.hint}>Çoğul: die {word.noun.plural}</Text>
      )}
      {inflection === "en" && !!word.verbForms && (
        <Text style={styles.hint}>
          Fiil halleri: {word.verbForms.base} · {word.verbForms.past} ·{" "}
          {word.verbForms.participle}
        </Text>
      )}
      {inflection === "de" && !!germanVerbLine(word) && (
        <Text style={styles.hint}>Fiil halleri: {germanVerbLine(word)}</Text>
      )}
      {!!word.type && (
        <Text style={styles.hint}>
          Tür: {word.type}
          {word.level ? ` · ${word.level}` : ""}
        </Text>
      )}
      {wordContexts(word).map((context) => (
        <View key={context.id} style={{ gap: 4 }}>
          <Text style={styles.label}>
            {context.kind === "personal"
              ? "Kendi örneğim"
              : `Kaynak cümle · ${context.storyTitle}`}
          </Text>
          <ExampleText
            word={word}
            sentence={context.sentence}
            selection={context.selection}
            style={styles.hint}
          />
          {!!context.meaning && (
            <Text style={styles.hint}>{context.meaning}</Text>
          )}
        </View>
      ))}
    </View>
  );
}
