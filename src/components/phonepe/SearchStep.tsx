import React from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../Touchable';
import { AppIcon } from '../AppIcon';
import { styles } from '../PhonePePaymentModal.styles';

export type SearchStepProps = {
  theme: import('../../theme/appTheme').AppTheme;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setStep: React.Dispatch<React.SetStateAction<"search" | "qr_scan" | "transfer" | "show_qr" | "waiting_return" | "confirm_save">>;
  isSearching: boolean;
  hasLedgerHistory: boolean;
  searchResults: import('../../services/phonepeContacts').PhonePeContact[];
  handleSelectContact: (contact: import('../../services/phonepeContacts').PhonePeContact) => void;
  currencyPrefix: string;
};

export function SearchStep({ theme, searchQuery, setSearchQuery, setStep, isSearching, hasLedgerHistory, searchResults, handleSelectContact, currencyPrefix }: SearchStepProps) {
  return (
    <View style={styles.contentWrap}>
      {/* Search Bar Input */}
      <View
        style={[
          styles.searchBarBox,
          {
            backgroundColor: theme.dark ? '#1a1033' : '#f8f5ff',
            borderColor: '#7c3aed',
          },
        ]}
      >
        <Text style={{ fontSize: 16, marginRight: 8 }}>🔍</Text>
        <TextInput
          style={[styles.searchTextInput, { color: theme.text }]}
          placeholder="Enter mobile number, UPI ID, or name"
          placeholderTextColor={theme.subtle}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
            <AppIcon name="x" size={16} color={theme.subtle} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => setStep('qr_scan')} style={{ padding: 4 }}>
            <Text style={{ fontSize: 16 }}>📷</Text>
          </TouchableOpacity>
        )}
      </View>
    
      {/* Subtitle / Category Label */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: theme.subtle }]}>
          {isSearching
            ? 'SEARCH RESULTS'
            : hasLedgerHistory
            ? 'RECENT UPI TRANSFERS'
            : 'PAY ANYONE'}
        </Text>
        {!isSearching && (
          <TouchableOpacity onPress={() => setStep('qr_scan')}>
            <Text style={styles.scanQrLinkText}>📷 Scan Any QR</Text>
          </TouchableOpacity>
        )}
      </View>
    
      {/* Contacts List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 380 }}
      >
        {searchResults.map((contact) => (
          <TouchableOpacity
            key={contact.id}
            style={[
              styles.contactCard,
              {
                backgroundColor: theme.surfaceAlt || (theme.dark ? '#181230' : '#ffffff'),
                borderColor: theme.borderSoft || '#e2e8f0',
              },
            ]}
            onPress={() => handleSelectContact(contact)}
            activeOpacity={0.7}
          >
            {/* Avatar */}
            <View
              style={[
                styles.contactAvatar,
                { backgroundColor: contact.avatarColor || '#5f259f' },
              ]}
            >
              <Text style={styles.avatarInitial}>
                {contact.name.charAt(0).toUpperCase()}
              </Text>
            </View>
    
            {/* Contact Details */}
            <View style={styles.contactDetailsCol}>
              <View style={styles.contactNameRow}>
                <Text
                  style={[styles.contactNameText, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {contact.name}
                </Text>
              </View>
    
              <Text style={[styles.contactUpiText, { color: theme.subtle }]} numberOfLines={1}>
                {contact.phone && !contact.upiId.startsWith(contact.phone) ? `+91 ${contact.phone} • ` : ''}{contact.upiId}
              </Text>
    
              {/* UPI handle badge: describes the ID's provider, never claims it was verified */}
              <View style={styles.phonePeBadgeRow}>
                <View style={styles.phonePeMiniBadge}>
                  <Text style={styles.phonePeMiniIcon}>{contact.isGuess ? '⚠️' : '🟣'}</Text>
                  <Text style={styles.phonePeMiniText}>
                    {contact.isGuess ? 'Not verified' : contact.hasPhonePe ? 'PhonePe UPI ID' : 'UPI ID'}
                  </Text>
                </View>
                <Text style={[styles.bankNameText, { color: theme.subtle }]}>
                  • {contact.bankName}
                </Text>
              </View>
            </View>
    
            {/* Right Amount / Chevron */}
            {contact.recentAmount ? (
              <View style={{ alignItems: 'flex-end', marginLeft: 6 }}>
                <Text style={[styles.recentAmountText, { color: theme.text }]}>
                  {currencyPrefix}{contact.recentAmount}
                </Text>
                {contact.recentDate && (
                  <Text style={[styles.recentDateText, { color: theme.subtle }]}>
                    {contact.recentDate}
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.chevronBox}>
                <AppIcon name="chevron-right" size={16} color={theme.subtle} />
              </View>
            )}
          </TouchableOpacity>
        ))}
    
        {searchResults.length === 0 && (
          <View style={styles.noResultsBox}>
            <Text style={{ fontSize: 32, marginBottom: 8 }}>🔍</Text>
            <Text style={[styles.noResultsTitle, { color: theme.text }]}>
              {isSearching ? 'No contacts found' : 'No UPI payments yet'}
            </Text>
            <Text style={[styles.noResultsDesc, { color: theme.subtle }]}>
              {isSearching
                ? 'Enter a 10-digit mobile number or a UPI ID such as name@okaxis.'
                : 'Search a mobile number or UPI ID above, or scan a QR code. People you pay will appear here.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
