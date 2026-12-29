import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import {
  AddressInput,
  deleteUserAddress,
  fetchUserAddresses,
  saveUserAddress,
  setDefaultUserAddress,
  UserAddress,
} from "@/lib/addresses";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function MyAddressScreen() {
  const router = useRouter();

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [label, setLabel] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [campus, setCampus] = useState("");
  const [block, setBlock] = useState("");
  const [room, setRoom] = useState("");
  const [instructions, setInstructions] = useState("");

  const loadAddresses = useCallback(async () => {
    try {
      const result = await fetchUserAddresses();
      setAddresses(result);
    } catch (error) {
      console.error("Load addresses error:", error);
      Alert.alert("Error", "Unable to load your addresses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAddresses();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadAddresses]);

  const resetForm = () => {
    setEditingId(null);
    setLabel("");
    setRecipientName("");
    setPhone("");
    setCampus("");
    setBlock("");
    setRoom("");
    setInstructions("");
    setShowForm(false);
  };

  const openAddForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (address: UserAddress) => {
    setEditingId(address.id);
    setLabel(address.label);
    setRecipientName(address.recipient_name);
    setPhone(address.phone);
    setCampus(address.campus);
    setBlock(address.block ?? "");
    setRoom(address.room ?? "");
    setInstructions(address.additional_instructions ?? "");
    setShowForm(true);
  };

  const handleSave = async () => {
    if (
      !label.trim() ||
      !recipientName.trim() ||
      !phone.trim() ||
      !campus.trim()
    ) {
      Alert.alert(
        "Incomplete details",
        "Please fill in the label, recipient name, phone number and campus/location.",
      );
      return;
    }

    const input: AddressInput = {
      label,
      recipient_name: recipientName,
      phone,
      campus,
      block,
      room,
      additional_instructions: instructions,
    };

    setSaving(true);

    try {
      await saveUserAddress(input, editingId ?? undefined);
      await loadAddresses();
      resetForm();
      Alert.alert("Success", "Address saved successfully.");
    } catch (error) {
      console.error("Save address error:", error);
      Alert.alert("Error", "Unable to save this address.");
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (address: UserAddress) => {
    if (address.is_default) return;

    try {
      await setDefaultUserAddress(address.id);
      await loadAddresses();
    } catch (error) {
      console.error("Set default address error:", error);
      Alert.alert("Error", "Unable to set the default address.");
    }
  };

  const handleDelete = (address: UserAddress) => {
    Alert.alert(
      "Delete address",
      `Are you sure you want to delete "${address.label}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteUserAddress(address.id);
              await loadAddresses();
            } catch (error) {
              console.error("Delete address error:", error);
              Alert.alert("Error", "Unable to delete this address.");
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
        </Pressable>

        <Text style={styles.headerTitle}>My Address</Text>

        <View style={styles.headerRight} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.intro}>
            <Text style={styles.title}>Your saved addresses</Text>
            <Text style={styles.subtitle}>
              Manage your delivery details for COD orders.
            </Text>
          </View>

          {!showForm && (
            <Pressable style={styles.addButton} onPress={openAddForm}>
              <Ionicons name="add-circle-outline" size={21} color="#FFFFFF" />
              <Text style={styles.addButtonText}>Add new address</Text>
            </Pressable>
          )}

          {showForm && (
            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>
                {editingId ? "Edit address" : "New address"}
              </Text>

              <TextField
                label="Address label"
                placeholder="e.g. Hostel, Home"
                value={label}
                onChangeText={setLabel}
              />

              <TextField
                label="Recipient name"
                placeholder="Full name"
                value={recipientName}
                onChangeText={setRecipientName}
              />

              <TextField
                label="Phone number"
                placeholder="e.g. 0123456789"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />

              <TextField
                label="Campus / Location"
                placeholder="e.g. UiTM Machang"
                value={campus}
                onChangeText={setCampus}
              />

              <TextField
                label="Block"
                placeholder="Block name or number (optional)"
                value={block}
                onChangeText={setBlock}
              />

              <TextField
                label="Room"
                placeholder="Room number (optional)"
                value={room}
                onChangeText={setRoom}
              />

              <TextField
                label="Additional instructions"
                placeholder="Landmark, directions or other details"
                value={instructions}
                onChangeText={setInstructions}
                multiline
                numberOfLines={3}
                style={styles.multiline}
              />

              <View style={styles.formActions}>
                <Pressable
                  style={styles.cancelButton}
                  onPress={resetForm}
                  disabled={saving}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={[styles.saveButton, saving && styles.disabledButton]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save address</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}

          {loading ? (
            <ActivityIndicator
              style={styles.loader}
              color={theme.colors.primary}
            />
          ) : addresses.length === 0 && !showForm ? (
            <View style={styles.emptyState}>
              <Ionicons
                name="location-outline"
                size={38}
                color={theme.colors.textMuted}
              />
              <Text style={styles.emptyTitle}>No addresses yet</Text>
              <Text style={styles.emptySubtitle}>
                Add an address to use Seller Delivery for your COD orders.
              </Text>
            </View>
          ) : (
            <View style={styles.addressList}>
              {addresses.map((address) => (
                <View key={address.id} style={styles.addressCard}>
                  <View style={styles.addressTop}>
                    <View style={styles.addressLabelRow}>
                      <Ionicons
                        name="location-outline"
                        size={19}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.addressLabel}>{address.label}</Text>
                    </View>

                    {address.is_default && (
                      <View style={styles.defaultBadge}>
                        <Text style={styles.defaultText}>Default</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.recipient}>{address.recipient_name}</Text>
                  <Text style={styles.addressDetail}>{address.phone}</Text>
                  <Text style={styles.addressDetail}>{address.campus}</Text>

                  {!!address.block && (
                    <Text style={styles.addressDetail}>
                      Block: {address.block}
                    </Text>
                  )}

                  {!!address.room && (
                    <Text style={styles.addressDetail}>
                      Room: {address.room}
                    </Text>
                  )}

                  {!!address.additional_instructions && (
                    <Text style={styles.instructions}>
                      {address.additional_instructions}
                    </Text>
                  )}

                  <View style={styles.addressActions}>
                    {!address.is_default && (
                      <Pressable
                        onPress={() => handleSetDefault(address)}
                        style={styles.actionButton}
                      >
                        <Text style={styles.actionText}>Set as default</Text>
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => openEditForm(address)}
                      style={styles.actionButton}
                    >
                      <Text style={styles.actionText}>Edit</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleDelete(address)}
                      style={styles.actionButton}
                    >
                      <Text style={styles.deleteText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 17,
    color: theme.colors.text,
  },
  headerRight: {
    width: 40,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  intro: {
    gap: 5,
  },
  title: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 21,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  addButton: {
    minHeight: 48,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addButtonText: {
    fontFamily: theme.fonts.bodyBold,
    color: "#FFFFFF",
    fontSize: 14,
  },
  formCard: {
    padding: 16,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 15,
  },
  sectionTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 17,
    color: theme.colors.text,
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: "top",
    paddingTop: 12,
  },
  formActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  saveButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    fontFamily: theme.fonts.bodyBold,
    color: "#FFFFFF",
  },
  disabledButton: {
    opacity: 0.6,
  },
  loader: {
    marginTop: 35,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 45,
    paddingHorizontal: 25,
    gap: 9,
  },
  emptyTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 16,
    color: theme.colors.text,
  },
  emptySubtitle: {
    fontFamily: theme.fonts.body,
    fontSize: 13,
    color: theme.colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  addressList: {
    gap: 12,
  },
  addressCard: {
    padding: 16,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 6,
  },
  addressTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  addressLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  addressLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 15,
    color: theme.colors.text,
  },
  defaultBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
  },
  defaultText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    color: "#FFFFFF",
  },
  recipient: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 14,
    color: theme.colors.text,
  },
  addressDetail: {
    fontFamily: theme.fonts.body,
    fontSize: 13,
    color: theme.colors.textMuted,
    lineHeight: 19,
  },
  instructions: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.textMuted,
    fontStyle: "italic",
    marginTop: 3,
  },
  addressActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
    marginTop: 8,
  },
  actionButton: {
    paddingVertical: 4,
  },
  actionText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    color: theme.colors.primary,
  },
  deleteText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    color: theme.colors.danger,
  },
});
