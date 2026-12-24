import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { LocateFixed, MapPin } from '@/src/components/icons';
import { TileMap } from '@/src/components/chat/TileMap';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import type { ChatLocation } from '@/src/features/messaging/chat';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';

const KIGALI = { latitude: -1.9441, longitude: 30.0619 };
const ROUGH_METRES = 150;

/** Nothing is sent until the person has seen the pin and pressed the button. */
export function LocationSheet({
  visible,
  onClose,
  onSend,
}: {
  visible: boolean;
  onClose: () => void;
  onSend: (location: ChatLocation) => void;
}) {
  const { t } = useI18n();
  const { colors, typography, spacing } = useTheme();
  const [point, setPoint] = useState<ChatLocation | null>(null);
  const [moved, setMoved] = useState(false);
  const [rough, setRough] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');

  const reset = () => {
    setPoint(null);
    setMoved(false);
    setRough(false);
    setError(null);
    setLabel('');
  };

  const findMe = async () => {
    if (finding) return;
    setFinding(true);
    setError(null);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setError(t('core.chatLocationOff'));
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setPoint({ latitude: coords.latitude, longitude: coords.longitude });
      setRough((coords.accuracy ?? 0) > ROUGH_METRES);
      setMoved(true);
    } catch {
      setError(t('core.chatLocationFailed'));
    } finally {
      setFinding(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      title={t('core.chatShareLocation')}
      onClose={() => {
        reset();
        onClose();
      }}
    >
      {!point ? (
        <View style={{ gap: spacing.sm }}>
          <MenuRow
            icon={<LocateFixed size={22} color={colors.primary} />}
            label={finding ? t('core.chatFinding') : t('core.chatWhereIAm')}
            onPress={() => void findMe()}
          />
          <MenuRow
            icon={<MapPin size={22} color={colors.primary} />}
            label={t('core.chatChooseOnMap')}
            onPress={() => setPoint(KIGALI)}
          />
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('core.chatSeeFirst')}</Text>
          <Notice message={error} tone="error" />
        </View>
      ) : (
        <View style={styles.form}>
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            {rough ? t('core.chatRough') : moved ? t('core.chatPinRight') : t('core.chatMoveMap')}
          </Text>
          <TileMap
            point={point}
            height={240}
            zoom={moved ? 16 : 13}
            labels={{ zoomIn: t('core.chatZoomIn'), zoomOut: t('core.chatZoomOut') }}
            onChange={(next) => {
              setPoint(next);
              setMoved(true);
              setRough(false);
            }}
          />
          <Input
            label={t('core.chatHowToFind')}
            value={label}
            maxLength={200}
            onChangeText={setLabel}
            placeholder={t('core.chatFindExample')}
          />
          <Button
            label={t('core.chatSendLocation')}
            disabled={!moved}
            onPress={() => {
              const location = {
                latitude: Number(point.latitude.toFixed(6)),
                longitude: Number(point.longitude.toFixed(6)),
                ...(label.trim() ? { label: label.trim() } : {}),
              };
              reset();
              onSend(location);
            }}
          />
          <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>
            {t('core.chatOnlyHere')}
          </Text>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ form: { gap: 12 } });
