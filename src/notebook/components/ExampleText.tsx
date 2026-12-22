import { Text, type StyleProp, type TextStyle } from "react-native";
import { useLanguage } from "../language";
import { theme } from "../../theme";
import { findInExample, rootPieces, type FindableWord } from "../../word-forms";

// An example sentence with the card's own word in colour, as in the stories:
// the saved word stands out and an ending stays plain.
export function ExampleText({
  word,
  sentence,
  selection,
  style,
}: {
  word: FindableWord;
  sentence: string;
  /** What was picked in the story, if the card's word differs from it. */
  selection?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { code } = useLanguage();
  const roots = findInExample(sentence, word, selection, code).flatMap(
    (match) => match.roots,
  );
  return (
    <Text selectable style={style}>
      {rootPieces(sentence, 0, { roots }).map((piece, index) =>
        piece.root ? (
          <Text key={index} style={{ color: theme.accent, fontWeight: "700" }}>
            {piece.text}
          </Text>
        ) : (
          piece.text
        ),
      )}
    </Text>
  );
}
