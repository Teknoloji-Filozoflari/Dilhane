import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { examPresentation, type ExamTest } from "../exams";
import { MenuActions } from "../notebook/mobile/MenuActions";
import { theme as t } from "../theme";
import { Action } from "./shared";

// One test in the phone's list; what is needed rarely is behind the dots.
export function PhoneTest({
  test,
  last,
  disabled,
  onStart,
  onEdit,
  onDelete,
}: {
  test: ExamTest;
  last: string;
  disabled: boolean;
  onStart: (mode: "study" | "exam") => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [source, setSource] = useState(false);
  const { title } = examPresentation(test);
  return (
    <View style={s.row}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.detail}>
            {test.questions.length} soru
            {test.minutes ? `, ${test.minutes} dakika` : ""}
            {test.section !== "Karma" ? `, ${test.section}` : ""}. {last}
          </Text>
        </View>
        <MenuActions
          label={`${title} menüsü`}
          items={[
            { label: "Düzenle", disabled, onPress: onEdit },
            ...(test.source
              ? [
                  {
                    label: source ? "Kaynağı gizle" : "Kaynağı göster",
                    onPress: () => setSource(!source),
                  },
                ]
              : []),
            { label: "Sil", danger: true, disabled, onPress: onDelete },
          ]}
        />
      </View>
      {source && <Text style={s.detail}>{test.source}</Text>}
      <View style={s.actions}>
        <Action
          label="Çalış"
          wide
          primary
          disabled={disabled}
          onPress={() => onStart("study")}
        />
        <Action
          label="Deneme"
          wide
          disabled={disabled}
          onPress={() => onStart("exam")}
        />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  row: {
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: t.line,
  },
  head: { flexDirection: "row", alignItems: "flex-start", marginRight: -10 },
  title: { fontSize: 16, lineHeight: 23, fontWeight: "600", color: t.ink },
  detail: { fontSize: 13, lineHeight: 19, color: t.muted },
  actions: { flexDirection: "row", gap: 10 },
});
