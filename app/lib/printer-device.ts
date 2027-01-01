/** Envio direto para a impressora pelo navegador (WebUSB e Web Bluetooth). Só roda no aparelho. */
export type Direct = "usb" | "bluetooth";

// Tipos mínimos: estas APIs não estão nas definições padrão do TypeScript.
type Endpoint = { direction: "in" | "out"; type: string; endpointNumber: number };
type UsbDevice = {
  productName?: string; configuration: { interfaces: { interfaceNumber: number; alternate: { endpoints: Endpoint[] } }[] } | null;
  open(): Promise<void>; selectConfiguration(n: number): Promise<void>; claimInterface(n: number): Promise<void>;
  transferOut(endpoint: number, data: Uint8Array): Promise<unknown>;
};
type Characteristic = {
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValueWithResponse(data: Uint8Array): Promise<void>; writeValueWithoutResponse(data: Uint8Array): Promise<void>;
};
type Gatt = { connected: boolean; connect(): Promise<Gatt>; getPrimaryServices(): Promise<{ getCharacteristics(): Promise<Characteristic[]> }[]> };
type BluetoothDevice = { name?: string; gatt?: Gatt };
type Nav = {
  usb?: { requestDevice(o: object): Promise<UsbDevice>; getDevices(): Promise<UsbDevice[]> };
  bluetooth?: { requestDevice(o: object): Promise<BluetoothDevice> };
};

// Serviços usados pelas impressoras térmicas Bluetooth mais comuns.
const SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb", "0000ff00-0000-1000-8000-00805f9b34fb", "0000ffe0-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455", "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
];

const nav = () => navigator as unknown as Nav;
export const supported = (mode: Direct) => !!nav()[mode];

type Link = { name: string; write(data: Uint8Array): Promise<void> };
// Vale enquanto o painel estiver aberto.
const links: Partial<Record<Direct, Link>> = {};

async function openUsb(device: UsbDevice): Promise<Link> {
  await device.open();
  if (!device.configuration) await device.selectConfiguration(1);
  for (const face of device.configuration?.interfaces ?? []) {
    const out = face.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
    if (!out) continue;
    await device.claimInterface(face.interfaceNumber);
    return { name: device.productName || "Impressora USB", write: async (data) => { await device.transferOut(out.endpointNumber, data); } };
  }
  throw new Error("Esse aparelho USB não aceita impressão direta.");
}

async function openBluetooth(device: BluetoothDevice): Promise<Link> {
  if (!device.gatt) throw new Error("Essa impressora não aceita conexão direta.");
  const gatt = await device.gatt.connect();
  for (const service of await gatt.getPrimaryServices()) {
    const target = (await service.getCharacteristics()).find((c) => c.properties.write || c.properties.writeWithoutResponse);
    if (!target) continue;
    return {
      name: device.name || "Impressora Bluetooth",
      write: async (data) => {
        if (!gatt.connected) await gatt.connect();
        // Bluetooth de baixa energia só aceita pedaços pequenos.
        for (let i = 0; i < data.length; i += 100) {
          const part = data.slice(i, i + 100);
          await (target.properties.write ? target.writeValueWithResponse(part) : target.writeValueWithoutResponse(part));
        }
      },
    };
  }
  throw new Error("Não encontrei como enviar dados para essa impressora.");
}

/** Abre a lista do navegador para a pessoa escolher a impressora. Precisa partir de um toque. */
export async function connect(mode: Direct): Promise<string> {
  const { usb, bluetooth } = nav();
  if (!(mode === "usb" ? usb : bluetooth)) throw new Error("Este navegador não permite conexão direta. Use o Chrome no Android ou no computador, ou escolha a impressora do sistema.");
  let link: Link;
  if (mode === "usb" && usb) link = await openUsb(await usb.requestDevice({ filters: [] }));
  else if (bluetooth) link = await openBluetooth(await bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES }));
  else throw new Error("Não foi possível conectar.");
  links[mode] = link;
  return link.name;
}

export async function send(mode: Direct, data: Uint8Array, copies: number): Promise<void> {
  let link = links[mode];
  // USB já autorizado volta sozinho; Bluetooth precisa de um novo toque depois de recarregar a página.
  if (!link && mode === "usb") {
    const known = (await nav().usb?.getDevices())?.[0];
    if (known) link = links.usb = await openUsb(known);
  }
  if (!link) throw new Error("Impressora desconectada. Abra a tela Impressora e toque em Conectar.");
  for (let i = 0; i < copies; i += 1) await link.write(data);
}
