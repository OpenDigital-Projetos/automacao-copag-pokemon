import { Client, GatewayIntentBits, TextChannel, EmbedBuilder } from 'discord.js';
import { UIProduct } from './types';

// Environment variables
const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const DISCORD_CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;

/**
 * Initialize Discord client
 */
export const initDiscordClient = async (): Promise<Client | null> => {
  if (!DISCORD_TOKEN) {
    console.log('Discord token not provided. Skipping Discord integration.');
    return null;
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
  });

  try {
    await client.login(DISCORD_TOKEN);
    console.log('Discord bot logged in successfully');
    return client;
  } catch (error) {
    console.error('Failed to connect to Discord:', error);
    return null;
  }
};

/**
 * Send notification to Discord
 */
export const sendDiscordNotification = async (
  client: Client | null,
  message: string,
  product?: UIProduct
): Promise<void> => {
  if (!client || !DISCORD_CHANNEL_ID) {
    console.log('Discord notification skipped:', message);
    return;
  }

  try {
    const channel = await client.channels.fetch(DISCORD_CHANNEL_ID);
    if (channel && channel instanceof TextChannel) {
      // If product details are provided, send an embed
      if (product) {
        const embed = new EmbedBuilder()
          .setTitle(product.productName)
          .setDescription(`**Preço**: R$ ${product.price.toFixed(2)}`)
          .setURL(product.link)
          .setColor(product.isAvailable ? '#00ff00' : '#ff0000')
          .setTimestamp();

        if (product.imageUrl) {
          embed.setImage(product.imageUrl);
        }

        await channel.send({ 
          content: message,
          embeds: [embed] 
        });
      } else {
        // Otherwise send a regular text message
        await channel.send(message);
      }
      
      console.log('Discord notification sent successfully');
    } else {
      console.error('Discord channel not found or not a text channel');
    }
  } catch (error) {
    console.error('Failed to send Discord notification:', error);
  }
};

/**
 * Send an embedded message with product details
 */
export const sendProductEmbed = async (
  client: Client | null,
  product: {
    name: string;
    description: string;
    price: number;
    imageUrl: string;
    link: string;
    isAvailable: boolean;
  }
): Promise<void> => {
  if (!client || !DISCORD_CHANNEL_ID) {
    console.log('Discord embed notification skipped');
    return;
  }

  try {
    const channel = await client.channels.fetch(DISCORD_CHANNEL_ID);
    if (channel && channel instanceof TextChannel) {
      const embed = new EmbedBuilder()
        .setTitle(product.name)
        .setDescription(`**Preço**: R$ ${product.price.toFixed(2)}`)
        .setURL(product.link)
        .setColor(product.isAvailable ? '#00ff00' : '#ff0000')
        .setTimestamp();

      if (product.imageUrl) {
        embed.setImage(product.imageUrl);
      }

      await channel.send({ embeds: [embed] });
      
      console.log('Discord embed notification sent successfully');
    } else {
      console.error('Discord channel not found or not a text channel');
    }
  } catch (error) {
    console.error('Failed to send Discord embed notification:', error);
  }
}; 