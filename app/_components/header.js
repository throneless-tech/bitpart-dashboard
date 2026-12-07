"use client";

// base imports
import React, { useEffect } from "react";
import { useRouter } from "next/navigation";

// fonts
import { geistMono } from "@/app/fonts";

// actions imports
import { logout } from "@/app/_actions/logout";
import { refreshSession } from "@/app/_lib/authClient";

// chakra ui imports
import {
  Box,
  ClientOnly,
  Flex,
  Heading,
  IconButton,
  Link,
  Menu,
  Portal,
  VisuallyHidden,
} from "@chakra-ui/react";

// components imports
import { Button } from "@/app/_components/ui/button";
import {
  ColorModeButton,
  useColorModeValue,
} from "@/app/_components/ui/color-mode";
import { toaster } from "@/app/_components/ui/toaster";
import { useSiteLinks } from "@/app/_components/siteLinks";
import LanguageMenu from "@/app/_components/languageMenu";
import { headerPages } from "@/app/_lib/headerPages";
import { Trans, useLingui } from "@lingui/react/macro";

// icons imports
import LogoWordmark from "@/app/_icons/logo-wordmark";
import MenuIcon from "@/app/_icons/menu";

export default function Header(props) {
  const router = useRouter();
  const color = useColorModeValue("black", "white");
  const textColor = useColorModeValue("purple.600", "purple.400");
  const { session } = props;
  const { t } = useLingui();
  const links = useSiteLinks();
  const sitePages = headerPages(links, {
    about: t`About Us`,
    faq: t`FAQ`,
    terms: t`Terms of Use and Privacy`,
  });
  const siteMenu = [
    ...sitePages,
    ...(links.donate ? [["donate", links.donate, t`Donate`]] : []),
  ];

  useEffect(() => {}, [session]);

  // submit form to attempt user login
  async function onSubmit(formData) {
    try {
      const res = await logout();

      if (res.success) {
        refreshSession();
        router.push("/login");
      } else {
        toaster.create({
          title: t`Logout not successful. Contact an administrator.`,
          type: "error",
        });
      }
    } catch (error) {
      toaster.create({
        title: t`Logout not successful. Contact an administrator.`,
        type: "error",
      });
    }
  }

  return (
    <Box
      className={geistMono.className}
      fontWeight={600}
      textTransform="uppercase"
    >
      <nav>
        <ClientOnly>
          <Flex gap={8} justify="space-between" width="100%">
            <Box>
              <Link as="a" href="/" width={200}>
                <VisuallyHidden>
                  <Trans>Bitpart</Trans>
                </VisuallyHidden>
                <LogoWordmark color={color} />
              </Link>
            </Box>
            <Flex alignItems="center" gap={1}>
              <LanguageMenu />
              <ColorModeButton />
              <Flex hideFrom="md">
                <Menu.Root>
                  <Menu.Trigger asChild>
                    <IconButton variant="none">
                      <MenuIcon color={color} />
                    </IconButton>
                  </Menu.Trigger>
                  <Portal>
                    <Menu.Positioner>
                      <Menu.Content
                        className={geistMono.className}
                        fontWeight={600}
                        textTransform="uppercase"
                      >
                        {session ? (
                          <>
                            <Menu.Item>
                              <Link
                                color={textColor}
                                href="/my-bots"
                                variant="plain"
                              >
                                {t`My Bots`}
                              </Link>
                            </Menu.Item>
                            {session.user?.isAdmin ? (
                              <Menu.Item>
                                <Link
                                  color={textColor}
                                  href="/manage"
                                  variant="plain"
                                >
                                  {t`Manage`}
                                </Link>
                              </Menu.Item>
                            ) : null}
                            <Menu.Item>
                              <Link
                                color={textColor}
                                href="/settings"
                                variant="plain"
                              >
                                {t`Settings`}
                              </Link>
                            </Menu.Item>
                            <Menu.Item>
                              <form action={onSubmit}>
                                <Button
                                  color={textColor}
                                  type="submit"
                                  variant="none"
                                >
                                  {t`Logout`}
                                </Button>
                              </form>
                            </Menu.Item>
                          </>
                        ) : (
                          <Menu.Item paddingY={2}>
                            <Link
                              color={textColor}
                              href="/login"
                              variant="plain"
                            >
                              {t`Login`}
                            </Link>
                          </Menu.Item>
                        )}
                        {siteMenu.map(([key, href, label]) => (
                          <Menu.Item key={key} paddingY={2} value={key}>
                            <Link
                              color={textColor}
                              href={href}
                              target={key === "donate" ? "_blank" : undefined}
                              variant="plain"
                            >
                              {label}
                            </Link>
                          </Menu.Item>
                        ))}
                      </Menu.Content>
                    </Menu.Positioner>
                  </Portal>
                </Menu.Root>
              </Flex>
            </Flex>
          </Flex>
          <Box hideBelow="md" marginTop={2}>
            <Flex justifyContent="space-between">
              <Flex gap={4}>
                <ClientOnly>
                  {session && (
                    <>
                      <Link color={textColor} href="/my-bots" variant="plain">
                        {t`My Bots`}
                      </Link>
                      {session.user?.isAdmin ? (
                        <Link color={textColor} href="/manage" variant="plain">
                          {t`Manage`}
                        </Link>
                      ) : null}
                      <Link color={textColor} href="/settings" variant="plain">
                        {t`Settings`}
                      </Link>
                    </>
                  )}
                  {sitePages.map(([key, href, label]) => (
                    <Link
                      color={textColor}
                      href={href}
                      key={key}
                      variant="plain"
                    >
                      {label}
                    </Link>
                  ))}
                </ClientOnly>
              </Flex>
              <Flex gap={4}>
                {links.donate ? (
                  <Button
                    as="a"
                    colorPalette="purple"
                    href={links.donate}
                    target="_blank"
                  >
                    {t`Donate`}
                  </Button>
                ) : null}
                <ClientOnly>
                  {session ? (
                    <form action={onSubmit}>
                      <Button color={textColor} type="submit" variant="none">
                        {t`Logout`}
                      </Button>
                    </form>
                  ) : (
                    <Link color={textColor} href="/login" variant="plain">
                      {t`Login`}
                    </Link>
                  )}
                </ClientOnly>
              </Flex>
            </Flex>
          </Box>
        </ClientOnly>
      </nav>
    </Box>
  );
}
